import { achievements } from '../../hub/achievements';
import { TavernAudio } from './audio';
import {
  BASIC_CARD_POOL,
  DRINKS,
  ENDINGS,
  getCardUpgradeCost,
  getMaxCandlesByLevel,
  getMaxHandByLevel,
  getPlayerMaxDrunkByLevel,
  GODDESS_CURSE_LIST,
  GODDESS_CURSES,
  GODDESS_LINES,
  HELL_TARGET_ROUND,
  MAX_CARD_LEVEL,
  RELICS,
  TRICK_CARDS,
} from './data';
import { addPlayerXp, persistDrunkenSave, recordDrunkenRun, unlockEnding } from './save';
import {
  ActiveCurse,
  DrinkId,
  DrunkenModeId,
  DrunkenSaveData,
  DuelPhase,
  EndingId,
  ExecutionCutIn,
  GlassSlot,
  GoddessCurseId,
  GoddessMood,
  HandCard,
  RelicId,
  TrayRosterItem,
  TrickCardId,
} from './types';

export interface LogEntry {
  text: string;
  tone: 'info' | 'player' | 'goddess' | 'danger' | 'gold';
}

export class DrunkenEngine {
  public phase: DuelPhase = 'title';
  public gameMode: DrunkenModeId = 'free';
  public round = 1;
  public streak = 0;
  public runScore = 0;
  public runOverdrunks = 0;
  public usedForbiddenThisRound = false;
  public cardsPlayedThisTurn = 0;

  public drinksDrunkThisRound = 0;
  public proofDrunkThisRound = 0;
  public lastXpGained = 0;
  public lastLevelsGained = 0;
  public lastWinSkippedTen = false;

  public candles = 2;
  public maxCandles = 2;
  public playerDrunk = 0;
  public playerMaxDrunk = 55;
  public goddessDrunk = 0;
  public goddessMaxDrunk = 100;

  public activeCurses: ActiveCurse[] = [];
  public pendingCurse: GoddessCurseId | null = null;

  public playerShieldReduction = 0; // 0, 0.75, 1.0
  public playerShieldSoberBonus = 0; // 10 at Shield LV.3
  public pendingPickBasicCount = 0; // >0 when Sleight of Hand card picker is open
  public goddessDoubleGulp = false;
  public goddessVulnMult = 1.0;
  public goddessCounterBlocked = false;
  public curseCounter = 0; // 0..3; pauses when Sloth is drunk!
  public slothPausedThisTray = false;
  public freeRerolls = 0;

  public glasses: GlassSlot[] = [];
  public trayRoster: TrayRosterItem[] = [];
  public consumedThisTray = 0;
  public trayCount = 0;
  public goddessPickingUid: number | null = null;
  public goddessActionHint = '';
  public hand: HandCard[] = [];
  public pendingCardUid: number | null = null;

  public goddessMood: GoddessMood = 'smug';
  public goddessSpeech = GODDESS_LINES.intro[0];
  public lastWinOverdrunk = false;
  public lastWinRewardCoins = 0;
  public activeEnding: EndingId | null = null;
  public executionCutIn: ExecutionCutIn | null = null;
  public logs: LogEntry[] = [];

  private nextUid = 1;
  private goddessCounterUsedThisTray = false;
  private cutInTimer: number | null = null;
  private onUpdate: () => void;

  constructor(
    public save: DrunkenSaveData,
    public audio: TavernAudio,
    onUpdate: () => void
  ) {
    this.gameMode = save.selectedMode;
    this.onUpdate = onUpdate;
  }

  public hasRelic(id: RelicId): boolean {
    const def = RELICS.find((r) => r.id === id);
    return def ? this.save.level >= def.unlockLevel : false;
  }

  public hasCurse(id: GoddessCurseId): boolean {
    return this.activeCurses.some((c) => c.id === id);
  }

  public getHellCurseTier(): 0 | 1 | 2 {
    if (this.gameMode !== 'hell99') return 0;
    if (this.round > 50) return 2;
    if (this.round > 25) return 1;
    return 0;
  }

  public getCurseDynamicDesc(id: GoddessCurseId): string {
    const tier = this.getHellCurseTier();
    const durText = tier === 2 ? '持续 2 轮·可叠加' : '本回合';
    switch (id) {
      case 'curse_heavy_hand': {
        const mult = tier === 2 ? 3 : tier === 1 ? 2.5 : 2;
        const flat = tier === 2 ? 20 : tier === 1 ? 15 : 10;
        return `【${durText}】你饮酒受到的醉意 x${mult} 并额外 +${flat}°！`;
      }
      case 'curse_card_limit':
        return `【${durText}】封印所有普通酒诡卡（仅【破诡圣印】可强行破封）！`;
      case 'curse_goddess_resist': {
        const pct = tier === 2 ? 70 : tier === 1 ? 60 : 50;
        return `【${durText}】绯月·醺儿受到的所有醉意直接减免 -${pct}%！`;
      }
      case 'curse_no_basic': {
        const drop = tier === 2 ? 2 : 1;
        return `【${durText}】无法获得任何新卡牌，且立刻随机弃掉 ${drop} 张手牌！`;
      }
      case 'curse_volatile': {
        const mult = tier === 2 ? 3 : tier === 1 ? 2.5 : 2;
        return `【${durText}】配出的 3 杯酒基础度数全部 x${mult}！`;
      }
      case 'curse_blur_roster':
        return `【${durText}】完全遮蔽酒单与配酒详情，且禁用【透视之眼】！`;
    }
  }

  public getCardLevel(id: TrickCardId): number {
    return Math.max(1, Math.min(MAX_CARD_LEVEL, this.save.cardLevels[id] ?? 1));
  }

  public get maxHandSize(): number {
    return getMaxHandByLevel(this.save.level);
  }

  public get playerDrunkPct(): number {
    return Math.min(150, Math.round((this.playerDrunk / this.playerMaxDrunk) * 100));
  }

  public get goddessDrunkPct(): number {
    return Math.min(150, Math.round((this.goddessDrunk / this.goddessMaxDrunk) * 100));
  }

  public dismissCutIn(): void {
    if (this.cutInTimer !== null) {
      clearTimeout(this.cutInTimer);
      this.cutInTimer = null;
    }
    this.executionCutIn = null;
    this.onUpdate();
  }

  public startNewRun(mode: DrunkenModeId = this.save.selectedMode): void {
    this.gameMode = mode;
    this.save.selectedMode = mode;
    persistDrunkenSave(this.save);

    this.round = 1;
    this.streak = 0;
    this.runScore = 0;
    this.runOverdrunks = 0;
    this.maxCandles = getMaxCandlesByLevel(this.save.level);
    this.candles = this.maxCandles;
    this.playerMaxDrunk = getPlayerMaxDrunkByLevel(this.save.level);
    this.logs = [];
    this.activeEnding = null;
    this.executionCutIn = null;
    this.lastXpGained = 0;
    this.lastLevelsGained = 0;
    this.lastWinSkippedTen = false;
    this.startRound();
  }

  public startRound(): void {
    this.maxCandles = getMaxCandlesByLevel(this.save.level);
    this.playerMaxDrunk = getPlayerMaxDrunkByLevel(this.save.level);
    this.playerDrunk = 0;
    this.goddessDrunk = 0;
    this.drinksDrunkThisRound = 0;
    this.proofDrunkThisRound = 0;
    this.lastWinSkippedTen = false;

    if (this.gameMode === 'hell99') {
      // Hell 99: Goddess drunkenness cap scales from 100° (Round 1) up to 1000° (Round 99)!
      this.goddessMaxDrunk = Math.round(100 + ((this.round - 1) / (HELL_TARGET_ROUND - 1)) * 900);
    } else {
      this.goddessMaxDrunk = 100 + (this.round - 1) * 30;
    }

    this.activeCurses = [];
    this.pendingCurse = null;
    this.playerShieldReduction = 0;
    this.playerShieldSoberBonus = 0;
    this.pendingPickBasicCount = 0;
    this.goddessDoubleGulp = false;
    this.goddessVulnMult = 1.0;
    this.goddessCounterBlocked = false;
    this.curseCounter = 0;
    this.slothPausedThisTray = false;
    this.usedForbiddenThisRound = false;
    this.cardsPlayedThisTurn = 0;
    this.pendingCardUid = null;
    this.freeRerolls = this.hasRelic('silver_opener') ? 1 : 0;
    this.trayCount = 0;
    this.goddessPickingUid = null;
    this.goddessActionHint = '';
    this.hand = [];
    this.goddessMood = 'smug';
    this.goddessSpeech = this.pickLine(GODDESS_LINES.intro);

    const initDraw = 1 + (this.hasRelic('silver_opener') ? 1 : 0);
    this.drawBasicCards(initDraw);
    const modeLabel = this.gameMode === 'hell99' ? `99轮地狱 · 第 ${this.round}/99 轮` : `自由模式 · 第 ${this.round} 轮`;
    this.addLog(`${modeLabel} 开始！女神醉意上限 ${this.goddessMaxDrunk}°`, 'gold');
    this.pourNewTray();
  }

  public pourNewTray(keepTurnCurse = false): void {
    // Decrement curse durations on new tray; remove expired curses!
    if (!keepTurnCurse) {
      this.activeCurses = this.activeCurses
        .map((c) => ({ ...c, remainingTrays: c.remainingTrays - 1 }))
        .filter((c) => c.remainingTrays > 0);
    }

    const pool = this.save.unlockedDrinks;
    const picked: DrinkId[] = [];

    const lows = pool.filter((id) => DRINKS[id].proof <= 5);
    const highs = pool.filter((id) => DRINKS[id].proof >= 9);
    picked.push(lows[Math.floor(Math.random() * lows.length)] ?? 'water');
    picked.push(highs[Math.floor(Math.random() * highs.length)] ?? 'crimson');
    picked.push(pool[Math.floor(Math.random() * pool.length)]);

    const tier = this.getHellCurseTier();
    const volatileMult = this.hasCurse('curse_volatile') ? (tier === 2 ? 3 : tier === 1 ? 2.5 : 2) : 1;

    this.glasses = picked.map((drinkId) => {
      const base = DRINKS[drinkId].proof;
      const eff = base > 0 ? Math.round(base * volatileMult) : base;
      return {
        uid: this.nextUid++,
        drinkId,
        proof: eff,
        multiplier: 1,
        revealed: true,
        consumed: false,
      };
    });

    this.trayRoster = picked.map((drinkId) => {
      const base = DRINKS[drinkId].proof;
      return {
        drinkId,
        baseProof: base > 0 ? Math.round(base * volatileMult) : base,
        consumed: false,
      };
    });

    this.trayCount++;
    this.consumedThisTray = 0;
    this.goddessPickingUid = null;
    this.goddessActionHint = '';
    this.goddessCounterUsedThisTray = false;
    this.goddessCounterBlocked = false;
    this.slothPausedThisTray = false;
    this.pendingCardUid = null;
    this.phase = 'preview';
    this.onUpdate();
  }

  public rerollTray(): void {
    if (this.phase !== 'preview') return;
    if (this.freeRerolls > 0) {
      this.freeRerolls--;
      this.audio.playShuffle();
      this.addLog('使用免费换酒重新配制 3 杯酒单！', 'info');
      this.pourNewTray(true);
      return;
    }
    const cost = 10;
    if (this.save.coins < cost) return;
    this.save.coins -= cost;
    persistDrunkenSave(this.save);
    this.audio.playShuffle();
    this.addLog(`花费 ${cost} 金币重新换酒！`, 'info');
    this.pourNewTray(true);
  }

  public beginShuffle(): void {
    if (this.phase !== 'preview') return;
    this.audio.playShuffle();
    this.phase = 'shuffling';
    this.goddessSpeech = this.pickLine(GODDESS_LINES.shuffle);
    this.onUpdate();

    setTimeout(() => {
      for (const g of this.glasses) {
        g.revealed = false;
      }
      this.shuffleArray(this.glasses);
      // Generous drunk-scaled basic card supplement:
      // <35%: 60%, 35~64%: 85%, >=65%: 100% (and >=80%: 2 cards!)
      const basicDrawChance =
        this.playerDrunkPct >= 65 ? 1.0 : this.playerDrunkPct >= 35 ? 0.85 : 0.6;
      if (this.trayCount > 1 && !this.hasCurse('curse_no_basic') && Math.random() < basicDrawChance) {
        const drawCount = this.playerDrunkPct >= 80 ? 2 : 1;
        this.drawBasicCards(drawCount);
        this.addLog(
          `微醺直觉（补卡率 ${Math.round(basicDrawChance * 100)}%）：随机补充了 ${drawCount} 张基本卡！`,
          'info'
        );
      }
      this.cardsPlayedThisTurn = 0;
      this.phase = 'player_turn';
      this.addLog('3 杯酒已打乱！本轮将选出 2 杯饮用。', 'info');
      this.onUpdate();
    }, 680);
  }

  private drawBasicCards(count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.hand.length >= this.maxHandSize) break;
      const cardId = BASIC_CARD_POOL[Math.floor(Math.random() * BASIC_CARD_POOL.length)];
      this.hand.push({ uid: this.nextUid++, cardId });
    }
  }

  private grantSpecificCard(cardId: TrickCardId): void {
    if (this.hand.length >= this.maxHandSize) {
      this.addLog(`手牌已满，未能收入【${TRICK_CARDS[cardId].name}】。`, 'info');
      return;
    }
    this.hand.push({ uid: this.nextUid++, cardId });
    this.audio.playCardGain();
    this.addLog(`饮酒获卡：得到【${TRICK_CARDS[cardId].icon} ${TRICK_CARDS[cardId].name} Lv.${this.getCardLevel(cardId)}】！`, 'gold');
  }

  public pickBasicCard(cardId: TrickCardId): void {
    if (this.pendingPickBasicCount <= 0) return;
    this.pendingPickBasicCount--;
    if (this.hand.length < this.maxHandSize) {
      this.hand.push({ uid: this.nextUid++, cardId });
      this.audio.playCardGain();
      this.addLog(`【袖里乾坤】自选了【${TRICK_CARDS[cardId].icon} ${TRICK_CARDS[cardId].name}】！`, 'gold');
    } else {
      this.addLog(`手牌已满，未能加入【${TRICK_CARDS[cardId].name}】。`, 'info');
    }
    this.onUpdate();
  }

  public canPlayCard(card: HandCard): boolean {
    if (this.phase !== 'player_turn' || this.pendingPickBasicCount > 0) return false;
    if (this.hasCurse('curse_card_limit') && card.cardId !== 'purge_curse') return false;
    if (this.hasCurse('curse_blur_roster') && card.cardId === 'peek') return false;
    const def = TRICK_CARDS[card.cardId];
    if (def.drunkThreshold && this.playerDrunkPct < def.drunkThreshold) return false;
    const unconsumed = this.glasses.filter((g) => !g.consumed).length;
    if (def.needsGlassTarget && unconsumed < 1) return false;
    return true;
  }

  public clickHandCard(uid: number): void {
    if (this.phase !== 'player_turn') return;
    if (this.pendingCardUid === uid) {
      this.pendingCardUid = null;
      this.onUpdate();
      return;
    }

    const card = this.hand.find((c) => c.uid === uid);
    if (!card || !this.canPlayCard(card)) return;
    const def = TRICK_CARDS[card.cardId];

    if (def.needsGlassTarget) {
      this.pendingCardUid = uid;
      this.audio.playClick();
      this.onUpdate();
      return;
    }

    this.executeCard(card, null);
  }

  public clickGlass(glassUid: number): void {
    if (this.phase !== 'player_turn') return;
    const glass = this.glasses.find((g) => g.uid === glassUid);
    if (!glass || glass.consumed) return;

    if (this.pendingCardUid !== null) {
      const card = this.hand.find((c) => c.uid === this.pendingCardUid);
      if (!card) {
        this.pendingCardUid = null;
        return;
      }
      this.executeCard(card, glass);
      return;
    }

    this.consumeGlass(glass, 'player');
    this.advanceAfterPlayerAction();
  }

  private executeCard(card: HandCard, target1: GlassSlot | null): void {
    const def = TRICK_CARDS[card.cardId];
    const lv = this.getCardLevel(card.cardId);
    this.hand = this.hand.filter((c) => c.uid !== card.uid);
    this.pendingCardUid = null;
    this.cardsPlayedThisTurn++;

    if (this.cardsPlayedThisTurn >= 3) {
      achievements.unlock('dg_combo_master');
    }

    if (def.category === 'forbidden') {
      this.usedForbiddenThisRound = true;
      achievements.unlock('dg_forbidden');
      this.audio.playForbidden();
    } else {
      this.audio.playCard();
    }

    let endedPlayerTurn = false;

    switch (card.cardId) {
      case 'peek':
        if (target1) {
          target1.revealed = true;
          if (lv === 2 && target1.proof >= 9) {
            target1.proof += 2;
            target1.taggedBy = '+2°';
          } else if (lv >= 3) {
            const other = this.glasses.find((g) => !g.consumed && !g.revealed && g.uid !== target1.uid);
            if (other) other.revealed = true;
          }
          const eff = Math.round(target1.proof * target1.multiplier);
          this.addLog(`【透视之眼 Lv.${lv}】查验：${DRINKS[target1.drinkId].name} (${eff}°)`, 'player');
        }
        break;
      case 'double_proof':
        if (target1) {
          const mult = lv === 1 ? 2 : lv === 2 ? 3 : 4;
          target1.multiplier *= mult;
          target1.revealed = true;
          target1.taggedBy = `x${Number(target1.multiplier.toFixed(1))}`;
          const eff = Math.round(target1.proof * target1.multiplier);
          this.addLog(
            `【恶魔祝福 Lv.${lv}】揭示【${DRINKS[target1.drinkId].name}】，烈度增至 ${eff}°（x${mult}）！`,
            'gold'
          );
        }
        break;
      case 'force_feed':
        if (target1) {
          const bonus = lv === 1 ? 0 : lv === 2 ? 3 : 7;
          if (bonus > 0) target1.proof += bonus;
          this.addLog(
            `【强行劝酒 Lv.${lv}】直接强迫女神饮下此杯${bonus > 0 ? `（额外 +${bonus}°）` : ''}！`,
            'player'
          );
          this.consumeGlass(target1, 'goddess');
          endedPlayerTurn = true;
        }
        break;
      case 'dilute':
        if (target1) {
          const keep = lv === 1 ? 0.65 : lv === 2 ? 0.45 : 0.25;
          // Positive proof reduces toward 0; negative (sobering) proof becomes even smaller (more negative)
          target1.proof =
            target1.proof < 0
              ? Math.round(target1.proof * (2 - keep))
              : Math.round(target1.proof * keep);
          target1.revealed = true;
          target1.taggedBy = '已稀释';
          const eff = Math.round(target1.proof * target1.multiplier);
          this.addLog(
            `【冰块稀释 Lv.${lv}】揭示【${DRINKS[target1.drinkId].name}】，烈度降至 ${eff}°！`,
            'player'
          );
        }
        break;
      case 'sober_pill': {
        const reduce = lv === 1 ? 3 : lv === 2 ? 6 : 10;
        this.playerDrunk = Math.max(0, this.playerDrunk - reduce);
        this.addLog(`【醒酒护符 Lv.${lv}】自身醉意 -${reduce}°！`, 'player');
        break;
      }
      case 'shield': {
        const red = lv === 1 ? 0.75 : 1.0;
        this.playerShieldReduction = Math.max(this.playerShieldReduction, red);
        if (lv >= 3) {
          this.playerShieldSoberBonus = Math.max(this.playerShieldSoberBonus, 10);
          this.addLog(`【防醉屏障 Lv.3】下次饮酒免疫 100% 醉意并额外醒酒 -10°！`, 'player');
        } else {
          this.addLog(`【防醉屏障 Lv.${lv}】下次饮酒醉意减免 ${Math.round(red * 100)}%！`, 'player');
        }
        break;
      }
      case 'double_gulp': {
        this.goddessDoubleGulp = true;
        const vulnAdd = lv === 1 ? 0 : lv === 2 ? 0.15 : 0.3;
        this.goddessVulnMult += vulnAdd;
        this.addLog(`【双杯连饮 Lv.${lv}】女神本回合必须连喝 2 杯${vulnAdd > 0 ? `且易醉 +${Math.round(vulnAdd * 100)}%` : ''}！`, 'gold');
        break;
      }
      case 'steal_card': {
        const pickN = lv === 1 ? 1 : 2;
        this.pendingPickBasicCount += pickN;
        if (lv >= 3) {
          this.playerDrunk = Math.max(0, this.playerDrunk - 4);
          this.addLog(`【袖里乾坤 Lv.3】醒酒 -4°，并请自选 2 张基本卡！`, 'gold');
        } else {
          this.addLog(`【袖里乾坤 Lv.${lv}】请自选 ${pickN} 张基本卡加入手牌！`, 'gold');
        }
        break;
      }
      case 'amplify_all': {
        const add = lv === 1 ? 4 : lv === 2 ? 7 : 10;
        for (const g of this.glasses) {
          if (!g.consumed) g.proof += add;
        }
        this.addLog(`【酒气升腾 Lv.${lv}】场上未饮酒杯基础度数 +${add}°！`, 'gold');
        break;
      }
      case 'blood_toast': {
        const pct = lv === 1 ? 0.3 : lv === 2 ? 0.5 : 1.0;
        const transfer = Math.max(6, Math.round(this.playerDrunk * pct));
        this.playerDrunk = Math.max(0, this.playerDrunk - transfer);
        this.goddessDrunk += Math.round(transfer * this.goddessVulnMult);
        this.goddessMood = 'flustered';
        this.addLog(`【🩸血酒共饮 Lv.${lv}】转移 ${Math.round(pct * 100)}%（${transfer}°）醉意给女神！`, 'danger');
        break;
      }
      case 'soul_shatter': {
        for (const g of this.glasses) {
          if (!g.consumed) g.revealed = true;
        }
        const mult = lv === 1 ? 1.3 : lv === 2 ? 1.5 : 2.0;
        this.goddessVulnMult = Math.max(this.goddessVulnMult, mult);
        this.addLog(`【🩸规则撕裂 Lv.${lv}】透视全场！女神本回合受到醉意 +${Math.round((mult - 1) * 100)}%！`, 'danger');
        break;
      }
      case 'purge_curse': {
        const hadCurse = this.activeCurses.length > 0;
        const removedNames = this.activeCurses.map((c) => GODDESS_CURSES[c.id].name);
        this.activeCurses = [];
        const backlash = lv === 1 ? 8 : lv === 2 ? 14 : 20;
        this.goddessDrunk += Math.round(backlash * this.goddessVulnMult);
        this.goddessMood = 'flustered';
        this.addLog(
          `【✝️破诡圣印 Lv.${lv}】${hadCurse ? `净化【${removedNames.join('、')}】并` : ''}反伤女神 +${backlash}° 醉意！`,
          'gold'
        );
        break;
      }
    }

    if (endedPlayerTurn) {
      this.advanceAfterGoddessForced();
    } else {
      this.onUpdate();
    }
  }

  private markRosterConsumed(drinkId: DrinkId, by: 'player' | 'goddess'): void {
    const item = this.trayRoster.find((r) => r.drinkId === drinkId && !r.consumed);
    if (item) {
      item.consumed = true;
      item.consumedBy = by;
    }
  }

  private consumeGlass(glass: GlassSlot, drinker: 'player' | 'goddess'): void {
    glass.consumed = true;
    glass.revealed = true;
    glass.consumedBy = drinker;
    this.consumedThisTray++;
    this.markRosterConsumed(glass.drinkId, drinker);

    const drinkDef = DRINKS[glass.drinkId];
    let delta = Math.round(glass.proof * glass.multiplier);

    const tier = this.getHellCurseTier();

    if (drinker === 'player') {
      if (this.hasCurse('curse_heavy_hand') && delta >= 0) {
        const mult = tier === 2 ? 3 : tier === 1 ? 2.5 : 2;
        const flat = tier === 2 ? 20 : tier === 1 ? 15 : 10;
        delta = Math.round(delta * mult + flat);
      }
      if (this.playerShieldReduction > 0 && delta > 0) {
        delta = Math.round(delta * (1 - this.playerShieldReduction));
        this.playerShieldReduction = 0;
      }
      if (this.playerShieldSoberBonus > 0) {
        delta -= this.playerShieldSoberBonus;
        this.playerShieldSoberBonus = 0;
      }
      this.playerDrunk = Math.max(0, this.playerDrunk + delta);
      this.drinksDrunkThisRound++;
      this.proofDrunkThisRound += Math.max(1, Math.abs(delta));

      // Generous coin gain per drink! (Greed gives +80 coins + 2 free rerolls!)
      const drinkCoins = 8 + (drinkDef.special === 'greed' ? 80 : 0);
      this.save.coins += drinkCoins;
      persistDrunkenSave(this.save);

      if (drinkDef.special === 'wrath') {
        for (const rem of this.glasses) {
          if (!rem.consumed) {
            rem.multiplier *= 2;
            rem.proof += 10;
            rem.taggedBy = `暴怒x${Number(rem.multiplier.toFixed(1))}`;
          }
        }
        this.addLog('【暴怒 · 怒火焚烧】剩余未饮酒杯烈度 x2 并 +10°！！', 'gold');
      } else if (drinkDef.special === 'lust') {
        const splash = Math.max(12, Math.round(this.goddessMaxDrunk * 0.1));
        this.goddessDrunk += splash;
        this.goddessVulnMult += 0.45;
        this.addLog(`【色欲 · 绯梦魅惑】溅射女神 +${splash}° 醉意，且本回合易醉 +45%！`, 'gold');
      } else if (drinkDef.special === 'sloth') {
        const extraSober = Math.max(7, Math.round(this.playerMaxDrunk * 0.25) - 8);
        this.playerDrunk = Math.max(0, this.playerDrunk - extraSober);
        this.playerShieldReduction = Math.max(this.playerShieldReduction, 0.5);
        this.slothPausedThisTray = true;
        this.addLog('【怠惰 · 静谧沉眠】深度醒酒 25% 上限，暂停醺诡并获 50% 护盾！', 'player');
      } else if (drinkDef.special === 'greed') {
        this.freeRerolls += 2;
        this.addLog('【贪婪 · 鎏金生财】获得 +80 金币与 +2 次免费换酒！', 'gold');
      } else if (drinkDef.special === 'gluttony') {
        addPlayerXp(this.save, 60);
        if (!this.hasCurse('curse_no_basic')) {
          this.drawBasicCards(2);
        }
        this.addLog('【暴食 · 贪食连饮】额外 +60 XP 并再抽 2 张基本卡！', 'gold');
      } else if (drinkDef.special === 'envy') {
        const pRatio = this.playerDrunk / this.playerMaxDrunk;
        const gRatio = this.goddessDrunk / this.goddessMaxDrunk;
        if (gRatio < pRatio) {
          const envyAdd = Math.max(18, Math.round((pRatio - gRatio) * this.goddessMaxDrunk * 0.6));
          this.goddessDrunk += envyAdd;
          this.addLog(`【嫉妒 · 嫉妒拉扯】按女神上限强行拉齐 60% 差值（+${envyAdd}°）！`, 'gold');
        }
      } else if (drinkDef.special === 'pride') {
        this.goddessCounterBlocked = true;
        this.goddessVulnMult += 0.5;
        this.addLog('【傲慢 · 君王威压】封印醺儿一切反制技，且本回合女神易醉 +50%！', 'gold');
      }

      if (delta >= 12) {
        this.audio.playHeavyHit();
        this.goddessMood = 'yandere';
        this.goddessSpeech = this.pickLine(GODDESS_LINES.playerHeavy);
      } else {
        this.audio.playClink();
        this.goddessSpeech = this.pickLine(GODDESS_LINES.playerSafe);
      }

      this.addLog(
        `你饮下【${drinkDef.name}】醉意 ${delta >= 0 ? '+' : ''}${delta}°（+${drinkCoins} 金币）`,
        delta >= 12 ? 'danger' : 'player'
      );

      // 3 Basic Drinks -> random Basic Card; 7 Sins -> exact corresponding Advanced Card! (Blocked by curse_no_basic)
      if (!this.hasCurse('curse_no_basic')) {
        if (drinkDef.isSin && drinkDef.grantCard) {
          this.grantSpecificCard(drinkDef.grantCard);
        } else {
          const randBasic = BASIC_CARD_POOL[Math.floor(Math.random() * BASIC_CARD_POOL.length)];
          this.grantSpecificCard(randBasic);
        }
      }
    } else {
      if (delta > 0) {
        delta = Math.round(delta * this.goddessVulnMult);
        if (this.hasCurse('curse_goddess_resist')) {
          const keep = tier === 2 ? 0.3 : tier === 1 ? 0.4 : 0.5;
          delta = Math.round(delta * keep);
        }
      }
      this.goddessDrunk = Math.max(0, this.goddessDrunk + delta);
      if (drinkDef.special === 'wrath') {
        for (const rem of this.glasses) {
          if (!rem.consumed) {
            rem.multiplier *= 2;
            rem.proof += 10;
          }
        }
        this.addLog('【暴怒 · 怒火焚烧】女神引燃酒桌，剩余未饮酒杯烈度 x2 并 +10°！', 'danger');
      } else if (drinkDef.special === 'lust') {
        this.playerDrunk += 8;
      }

      if (delta >= 12) {
        this.audio.playHeavyHit();
        this.goddessMood = this.goddessDrunkPct >= 70 ? 'wasted' : 'flustered';
        this.goddessSpeech = this.pickLine(GODDESS_LINES.goddessHeavy);
      } else {
        this.audio.playClink();
        this.goddessMood = this.goddessDrunkPct >= 55 ? 'tipsy' : 'smug';
        this.goddessSpeech = this.pickLine(GODDESS_LINES.goddessSafe);
      }
      this.addLog(
        `绯月·醺儿饮下【${drinkDef.name}】，醉意 ${delta >= 0 ? '+' : ''}${delta}°（当前 ${this.goddessDrunk}/${this.goddessMaxDrunk}°）`,
        delta >= 12 ? 'gold' : 'goddess'
      );
    }
  }

  private finishTrayOrContinue(nextPhase: 'player_turn' | 'goddess_turn'): void {
    const remaining = this.glasses.filter((g) => !g.consumed);
    if (this.consumedThisTray >= 2 || remaining.length === 0) {
      // Only decide win / lose / draw AFTER both sides finish drinking!
      if (this.checkRoundEnd()) return;

      this.goddessVulnMult = 1.0;
      this.goddessPickingUid = null;
      this.goddessActionHint = '本轮 3 选 2 结束，揭晓剩余酒杯……';
      remaining.forEach((g) => (g.revealed = true));
      this.addLog('本轮 3 选 2 已饮毕，揭晓剩余酒杯！', 'info');
      this.phase = 'shuffling';
      this.onUpdate();
      setTimeout(() => {
        if (this.phase === 'shuffling') {
          if (!this.slothPausedThisTray) {
            this.curseCounter++;
          }
          if (this.curseCounter >= 3) {
            this.curseCounter = 0;
            this.pendingCurse =
              GODDESS_CURSE_LIST[Math.floor(Math.random() * GODDESS_CURSE_LIST.length)].id;
            this.goddessMood = 'yandere';
            this.goddessSpeech = '已经喝了三轮呢～下回合接招我的强力「醺诡」吧！';
            this.audio.playForbidden();
            this.phase = 'curse_pick';
            this.onUpdate();
            return;
          }
          this.pourNewTray(false);
        }
      }, 1400);
      return;
    }

    if (nextPhase === 'goddess_turn') {
      this.phase = 'goddess_turn';
      this.goddessPickingUid = null;
      this.goddessActionHint = '绯月·醺儿轻晃酒杯，正在审视桌上的酒……';
      this.onUpdate();
      setTimeout(() => {
        if (this.phase !== 'goddess_turn') return;
        this.runGoddessTurn();
      }, 1150);
    } else {
      this.cardsPlayedThisTurn = 0;
      this.goddessActionHint = '';
      this.phase = 'player_turn';
      this.onUpdate();
    }
  }

  public acceptPendingCurse(): void {
    if (this.phase !== 'curse_pick' || !this.pendingCurse) return;
    const def = GODDESS_CURSES[this.pendingCurse];
    const tier = this.getHellCurseTier();
    const duration = tier === 2 ? 2 : 1;

    // In Hell 99 > round 50: curses last 2 trays & stack with existing active curses!
    if (tier === 2) {
      // Decrement existing curses first, then stack new one
      this.activeCurses = this.activeCurses
        .map((c) => ({ ...c, remainingTrays: c.remainingTrays - 1 }))
        .filter((c) => c.remainingTrays > 0);
      const existing = this.activeCurses.find((c) => c.id === this.pendingCurse);
      if (existing) {
        existing.remainingTrays = Math.max(existing.remainingTrays, duration);
      } else {
        this.activeCurses.push({ id: this.pendingCurse, remainingTrays: duration });
      }
    } else {
      this.activeCurses = [{ id: this.pendingCurse, remainingTrays: duration }];
    }

    if (this.pendingCurse === 'curse_no_basic' && this.hand.length > 0) {
      const dropN = tier === 2 ? 2 : 1;
      for (let i = 0; i < dropN && this.hand.length > 0; i++) {
        const dropIdx = Math.floor(Math.random() * this.hand.length);
        const dropped = this.hand.splice(dropIdx, 1)[0];
        this.addLog(`【断供契约】随机弃掉了你的【${TRICK_CARDS[dropped.cardId].name}】！`, 'danger');
      }
    }

    const dynDesc = this.getCurseDynamicDesc(this.pendingCurse);
    this.pendingCurse = null;
    this.audio.playCard();
    this.addLog(`【醺诡生效 · ${def.icon} ${def.name}】${dynDesc}`, 'danger');
    this.pourNewTray(true);
  }

  public rerollPendingCurse(): void {
    if (this.phase !== 'curse_pick' || !this.pendingCurse) return;
    const cost = 15;
    if (this.save.coins < cost) return;
    const candidates = GODDESS_CURSE_LIST.filter((c) => c.id !== this.pendingCurse);
    if (candidates.length === 0) return;
    this.save.coins -= cost;
    persistDrunkenSave(this.save);
    this.pendingCurse = candidates[Math.floor(Math.random() * candidates.length)].id;
    this.audio.playShuffle();
    this.addLog(`花费 ${cost} 金币重掷了本回合的负面规则！`, 'gold');
    this.onUpdate();
  }

  private advanceAfterPlayerAction(): void {
    this.finishTrayOrContinue('goddess_turn');
  }

  private advanceAfterGoddessForced(): void {
    this.goddessVulnMult = 1.0;
    this.finishTrayOrContinue('player_turn');
  }

  private runGoddessTurn(): void {
    const remaining = this.glasses.filter((g) => !g.consumed);
    if (remaining.length === 0) {
      this.pourNewTray();
      return;
    }

    if (
      !this.goddessCounterBlocked &&
      !this.goddessCounterUsedThisTray &&
      Math.random() < 0.28 + Math.min(0.25, this.round * 0.03)
    ) {
      this.goddessCounterUsedThisTray = true;
      const roll = Math.random();
      this.goddessSpeech = this.pickLine(GODDESS_LINES.goddessCounter);
      if (roll < 0.38 && remaining.length >= 2) {
        remaining.forEach((g) => (g.revealed = false));
        this.shuffleArray(this.glasses);
        this.audio.playShuffle();
        this.goddessActionHint = '绯月·醺儿发动【暗夜重洗】，打乱了剩余酒杯！';
        this.addLog('【女神诡术 · 暗夜重洗】绯月·醺儿打乱并遮蔽了剩余酒杯！', 'danger');
      } else if (roll < 0.72) {
        const pick = remaining[Math.floor(Math.random() * remaining.length)];
        pick.proof += 4;
        this.audio.playCard();
        this.goddessActionHint = '绯月·醺儿发动【魔焰加烈】，偷偷加重了一杯酒！';
        this.addLog('【女神诡术 · 魔焰加烈】她偷偷给某杯酒加了 +4° 烈度！', 'danger');
      } else {
        this.playerDrunk += 3;
        this.audio.playHeavyHit();
        this.goddessActionHint = '绯月·醺儿发动【魅惑微醺】，你的醉意上升了！';
        this.addLog('【女神诡术 · 魅惑微醺】浓郁酒香扑面而来，你醉意 +3°！', 'danger');
      }
      this.onUpdate();
      setTimeout(() => {
        if (this.phase !== 'goddess_turn') return;
        this.goddessPickAndDrink(this.goddessDoubleGulp ? 2 : 1);
      }, 1050);
      return;
    }

    this.goddessPickAndDrink(this.goddessDoubleGulp ? 2 : 1);
  }

  private goddessPickAndDrink(gulpsLeft: number): void {
    this.goddessDoubleGulp = false;
    const avail = this.glasses.filter((g) => !g.consumed);
    if (gulpsLeft <= 0 || avail.length === 0) {
      this.goddessPickingUid = null;
      this.goddessVulnMult = 1.0;
      this.finishTrayOrContinue('player_turn');
      return;
    }

    const revealedSafe = avail.filter((g) => g.revealed && g.proof * g.multiplier <= 5);
    const hidden = avail.filter((g) => !g.revealed);
    let chosen: GlassSlot;
    if (revealedSafe.length > 0) {
      chosen = revealedSafe[0];
    } else if (hidden.length > 0) {
      chosen = hidden[Math.floor(Math.random() * hidden.length)];
    } else {
      avail.sort((a, b) => a.proof * a.multiplier - b.proof * b.multiplier);
      chosen = avail[0];
    }

    const slotIdx = this.glasses.indexOf(chosen) + 1;
    this.goddessPickingUid = chosen.uid;
    this.goddessActionHint = `绯月·醺儿伸手指向了 #${slotIdx} 号酒杯……`;
    this.audio.playClick();
    this.onUpdate();

    setTimeout(() => {
      if (this.phase !== 'goddess_turn') return;
      this.goddessPickingUid = null;
      this.consumeGlass(chosen, 'goddess');

      if (gulpsLeft > 1 && this.glasses.some((g) => !g.consumed)) {
        this.goddessActionHint = '【双杯连饮】绯月·醺儿正准备再饮第二杯……';
        this.onUpdate();
        setTimeout(() => {
          if (this.phase !== 'goddess_turn') return;
          this.goddessPickAndDrink(gulpsLeft - 1);
        }, 950);
      } else {
        this.goddessVulnMult = 1.0;
        this.finishTrayOrContinue('player_turn');
      }
    }, 900);
  }

  private convertDrinksToXp(bonusXp = 0): void {
    const gain = Math.round(this.drinksDrunkThisRound * 12 + this.proofDrunkThisRound * 1.5 + bonusXp);
    const { levelsGained } = addPlayerXp(this.save, gain);
    this.lastXpGained = gain;
    this.lastLevelsGained = levelsGained;
    if (this.save.level >= 15) {
      achievements.unlock('dg_relic_all');
    }
  }

  private checkRoundEnd(): boolean {
    const playerOut = this.playerDrunk >= this.playerMaxDrunk;
    const goddessOut = this.goddessDrunk >= this.goddessMaxDrunk;
    if (playerOut && goddessOut) {
      this.handleRoundDraw();
      return true;
    }
    if (goddessOut) {
      this.handleRoundWin();
      return true;
    }
    if (playerOut) {
      this.handleRoundLose();
      return true;
    }
    return false;
  }

  private handleRoundDraw(): void {
    this.convertDrinksToXp(15);
    this.audio.playForbidden();
    this.goddessMood = 'flustered';
    this.addLog('双方同时超过醉意上限！平局重来（不消耗灵魂蜡烛）！', 'gold');

    this.showCutIn(
      {
        kind: 'draw',
        title: '双双倒下 // 平局重来！',
        subtitle: `双方同时超标！不扣灵魂蜡烛，本轮重开（+${this.lastXpGained} XP）`,
        line: '呜……居然同归于尽了？不算不算，这轮重新来过！',
        mood: 'flustered',
      },
      () => {
        this.startRound();
      }
    );
  }

  private showCutIn(cutIn: ExecutionCutIn, onDone: () => void): void {
    this.executionCutIn = cutIn;
    this.onUpdate();
    if (this.cutInTimer !== null) clearTimeout(this.cutInTimer);
    this.cutInTimer = window.setTimeout(() => {
      this.executionCutIn = null;
      this.cutInTimer = null;
      onDone();
    }, 2200);
  }

  private handleRoundWin(): void {
    const excess = this.goddessDrunk - this.goddessMaxDrunk;
    const overThreshold = this.hasRelic('golden_chalice') ? 8 : 10;
    const isOverdrunk = excess >= overThreshold;

    this.streak++;
    this.save.totalWins++;
    if (this.streak > this.save.bestStreak) this.save.bestStreak = this.streak;
    if (this.gameMode === 'hell99' && this.round > this.save.bestHellRound) {
      this.save.bestHellRound = this.round;
    }

    // Generous coins
    let coinsEarned = 70 + this.round * 12;
    let pts = 350 + this.round * 150;
    if (isOverdrunk) {
      this.runOverdrunks++;
      this.save.totalOverdrunks++;
      coinsEarned += 80 + (this.hasRelic('golden_chalice') ? 50 : 0);
      pts += 450 + excess * 15;
      this.goddessSpeech = GODDESS_LINES.overdrunk[0];
      achievements.unlock('dg_overdrunk');

      // Hell 99 mode: Overdrunk has 45% chance to skip 10 rounds!
      if (this.gameMode === 'hell99' && this.round < HELL_TARGET_ROUND && Math.random() < 0.45) {
        this.lastWinSkippedTen = true;
        coinsEarned += 60;
      }
    }

    achievements.unlock('dg_first_win');
    if (this.playerDrunkPct <= 20) achievements.unlock('dg_clean_sweep');
    if (this.streak >= 3) achievements.unlock('dg_streak3');

    this.save.coins += coinsEarned;
    this.convertDrinksToXp(isOverdrunk ? 35 : 20);
    this.runScore += pts;
    this.lastWinOverdrunk = isOverdrunk;
    this.lastWinRewardCoins = coinsEarned;
    this.goddessMood = 'wasted';
    persistDrunkenSave(this.save);

    this.audio.playExecution(isOverdrunk);

    const hasAllRelics = RELICS.every((r) => this.hasRelic(r.id));
    const finishWin = () => {
      if (this.gameMode === 'hell99' && this.round >= HELL_TARGET_ROUND) {
        this.triggerEnding('end_true');
        return;
      }
      if (this.gameMode === 'free' && hasAllRelics && isOverdrunk && this.round >= 3) {
        this.triggerEnding('end_true');
        return;
      }
      if (this.gameMode === 'free' && this.usedForbiddenThisRound && this.playerDrunkPct >= 75) {
        this.triggerEnding('end_forbidden');
        return;
      }
      this.phase = 'round_win';
      this.onUpdate();
    };

    const skipNote = this.lastWinSkippedTen ? ' · ⚡ 触发地狱跃迁：跳过 10 轮！' : '';
    this.showCutIn(
      {
        kind: isOverdrunk ? 'overdrunk' : 'win',
        title: isOverdrunk ? '超醉斩杀 // OVERDRUNK!' : '女神醉倒 // VICTORY!',
        subtitle: isOverdrunk
          ? `醉意溢出 +${excess}°！${skipNote}`
          : `绯月·醺儿醉意爆表，本轮胜利！`,
        line: isOverdrunk
          ? '呜哇！天旋地转……度数超标了……我、我认输啦！'
          : '唔……好晕……居然被你灌醉了……',
        mood: 'wasted',
      },
      finishWin
    );
  }

  private handleRoundLose(): void {
    this.candles--;
    this.audio.playBlackout();
    this.goddessMood = 'yandere';

    // Convert drinks to XP & grant consolation coins even on defeat!
    const consolationCoins = 25 + this.drinksDrunkThisRound * 8;
    this.save.coins += consolationCoins;
    this.convertDrinksToXp(10);
    persistDrunkenSave(this.save);

    const finishLose = () => {
      if (this.candles <= 0) {
        this.triggerEnding('end_blackout');
        return;
      }
      this.phase = 'round_lose';
      this.addLog(
        `你断片了！熄灭 1 根蜡烛（剩余 ${this.candles} 根），饮酒转化为 +${this.lastXpGained} XP 与 +${consolationCoins} 金币。`,
        'danger'
      );
      this.onUpdate();
    };

    this.showCutIn(
      {
        kind: 'blackout',
        title: '断片处决 // BLACKOUT!',
        subtitle: `饮酒转化为 +${this.lastXpGained} XP · 慰问金币 +${consolationCoins}`,
        line: '呵呵呵，断片了吧？今晚你哪儿也别想逃哦～',
        mood: 'yandere',
      },
      finishLose
    );
  }

  public retryAfterCandleLoss(): void {
    if (this.phase !== 'round_lose') return;
    this.startRound();
  }

  public enterDarkBar(): void {
    this.phase = 'bar';
    this.onUpdate();
  }

  public nextRoundFromBar(): void {
    if (this.gameMode === 'hell99' && this.lastWinSkippedTen) {
      this.round = Math.min(HELL_TARGET_ROUND, this.round + 10);
    } else {
      this.round++;
    }
    this.startRound();
  }

  public claimEscapeEnding(): void {
    if (this.playerDrunkPct <= 20) {
      this.triggerEnding('end_sober');
    } else if (this.runOverdrunks >= 2) {
      this.triggerEnding('end_overdrunk');
    } else {
      this.triggerEnding('end_normal');
    }
  }

  public triggerEnding(id: EndingId): void {
    this.activeEnding = id;
    unlockEnding(this.save, id);
    if (id === 'end_true') achievements.unlock('dg_true_ending');
    if (this.save.unlockedEndings.length >= 4) achievements.unlock('dg_all_endings');

    const now = new Date();
    const dateStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    recordDrunkenRun(this.save, {
      id: `${Date.now()}`,
      date: dateStr,
      mode: this.gameMode,
      score: this.runScore,
      wins: this.streak,
      maxRound: this.round,
      overdrunks: this.runOverdrunks,
      endingTitle: ENDINGS[id].title,
    });

    this.phase = 'ending';
    this.onUpdate();
  }

  // ===== Dark Bar Shop (Strictly Unlock Drinks, Unlock Cards, Upgrade Cards LV.1->3) =====
  public unlockSinDrink(id: DrinkId): boolean {
    const def = DRINKS[id];
    if (!def.unlockCost || this.save.unlockedDrinks.includes(id)) return false;
    if (this.save.coins < def.unlockCost) return false;
    this.save.coins -= def.unlockCost;
    this.save.unlockedDrinks.push(id);
    if (def.grantCard && !this.save.unlockedCards.includes(def.grantCard)) {
      this.save.unlockedCards.push(def.grantCard);
    }
    this.checkSinAchievement();
    persistDrunkenSave(this.save);
    this.audio.playWin(false);
    this.onUpdate();
    return true;
  }

  public upgradeCard(id: TrickCardId): boolean {
    if (!this.save.unlockedCards.includes(id)) return false;
    const cur = this.getCardLevel(id);
    if (cur >= MAX_CARD_LEVEL) return false;
    const cost = getCardUpgradeCost(cur);
    if (this.save.coins < cost) return false;
    this.save.coins -= cost;
    this.save.cardLevels[id] = cur + 1;
    persistDrunkenSave(this.save);
    this.audio.playWin(false);
    this.onUpdate();
    return true;
  }

  private checkSinAchievement(): void {
    const sins = this.save.unlockedDrinks.filter((id) => DRINKS[id].isSin).length;
    if (sins >= 3) {
      achievements.unlock('dg_sin_collector');
    }
  }

  private addLog(text: string, tone: LogEntry['tone']): void {
    this.logs.unshift({ text, tone });
    if (this.logs.length > 6) this.logs.pop();
  }

  private pickLine(arr: string[]): string {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  private shuffleArray<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
}
