import { achievements } from '../../hub/achievements';
import { TavernAudio } from './audio';
import {
  BASIC_CARD_POOL,
  DRINKS,
  ENDINGS,
  GODDESS_CURSE_LIST,
  GODDESS_CURSES,
  GODDESS_LINES,
  RELICS,
  TRICK_CARDS,
} from './data';
import { persistDrunkenSave, recordDrunkenRun, unlockEnding } from './save';
import {
  DrinkId,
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
  public round = 1;
  public streak = 0;
  public runScore = 0;
  public runOverdrunks = 0;
  public usedForbiddenThisRound = false;
  public cardsPlayedThisTurn = 0;

  public candles = 2;
  public maxCandles = 2;
  public playerDrunk = 0;
  public playerMaxDrunk = 55;
  public goddessDrunk = 0;
  public goddessMaxDrunk = 55;

  public activeCurses: GoddessCurseId[] = [];
  public pendingCurse: GoddessCurseId | null = null;

  public playerShield = false;
  public goddessDoubleGulp = false;
  public goddessVulnMult = 1.0;
  public freeRerolls = 0;

  public glasses: GlassSlot[] = [];
  public trayRoster: TrayRosterItem[] = [];
  public consumedThisTray = 0;
  public trayCount = 0;
  public goddessPickingUid: number | null = null;
  public goddessActionHint = '';
  public hand: HandCard[] = [];
  public pendingCardUid: number | null = null;
  public swapFirstGlassUid: number | null = null;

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
    this.onUpdate = onUpdate;
  }

  public hasRelic(id: RelicId): boolean {
    return this.save.relics.includes(id);
  }

  public hasCurse(id: GoddessCurseId): boolean {
    return this.activeCurses.includes(id);
  }

  public get maxHandSize(): number {
    return 3 + this.save.maxHandBonus;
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

  public startNewRun(): void {
    this.round = 1;
    this.streak = 0;
    this.runScore = 0;
    this.runOverdrunks = 0;
    this.maxCandles = 2 + this.save.maxCandlesBonus;
    this.candles = this.maxCandles;
    this.playerMaxDrunk = 55 + (this.hasRelic('goddess_shard') ? 10 : 0);
    this.logs = [];
    this.activeEnding = null;
    this.executionCutIn = null;
    this.startRound();
  }

  public startRound(): void {
    this.playerDrunk = 0;
    this.goddessDrunk = 0;
    this.goddessMaxDrunk = 55 + (this.round - 1) * 12;
    this.activeCurses = [];
    this.pendingCurse = null;
    this.playerShield = false;
    this.goddessDoubleGulp = false;
    this.goddessVulnMult = 1.0;
    this.usedForbiddenThisRound = false;
    this.cardsPlayedThisTurn = 0;
    this.pendingCardUid = null;
    this.swapFirstGlassUid = null;
    this.freeRerolls = this.hasRelic('silver_opener') ? 1 : 0;
    this.trayCount = 0;
    this.goddessPickingUid = null;
    this.goddessActionHint = '';
    this.hand = [];
    this.goddessMood = 'smug';
    this.goddessSpeech = this.pickLine(GODDESS_LINES.intro);
    this.audio.speak(this.goddessSpeech, 'smug');

    // Scarce starting hand: 1 random basic card (+1 with Silver Opener)
    const initDraw = 1 + (this.hasRelic('silver_opener') ? 1 : 0);
    this.drawBasicCards(initDraw);
    this.addLog(`第 ${this.round} 轮拼酒开始！每轮固定 3 杯选 2 杯饮用，女神上限 ${this.goddessMaxDrunk}°`, 'gold');
    this.pourNewTray();
  }

  public pourNewTray(): void {
    // Fixed 3 drinks per tray (3选2喝)
    const pool = this.save.unlockedDrinks;
    const picked: DrinkId[] = [];

    // 1 safe/low drink, 1 medium/random drink, 1 high-proof drink
    const lows = pool.filter((id) => DRINKS[id].proof <= 5);
    const highs = pool.filter((id) => DRINKS[id].proof >= 15);
    picked.push(lows[Math.floor(Math.random() * lows.length)] ?? 'water');
    picked.push(highs[Math.floor(Math.random() * highs.length)] ?? 'hellfire');
    picked.push(pool[Math.floor(Math.random() * pool.length)]);

    const volatileBonus = this.hasCurse('curse_volatile') ? 3 : 0;

    this.glasses = picked.map((drinkId) => ({
      uid: this.nextUid++,
      drinkId,
      proof: DRINKS[drinkId].proof + volatileBonus,
      multiplier: 1,
      revealed: true,
      consumed: false,
    }));

    this.trayRoster = picked.map((drinkId) => ({
      drinkId,
      baseProof: DRINKS[drinkId].proof + volatileBonus,
      consumed: false,
    }));

    this.trayCount++;
    this.consumedThisTray = 0;
    this.goddessPickingUid = null;
    this.goddessActionHint = '';
    this.goddessCounterUsedThisTray = false;
    this.pendingCardUid = null;
    this.swapFirstGlassUid = null;
    this.phase = 'preview';
    this.onUpdate();
  }

  public rerollTray(): void {
    if (this.phase !== 'preview') return;
    if (this.freeRerolls > 0) {
      this.freeRerolls--;
      this.audio.playShuffle();
      this.addLog('使用免费重调重新配制 3 杯酒单！', 'info');
      this.pourNewTray();
      return;
    }
    const cost = 15;
    if (this.save.coins < cost) return;
    this.save.coins -= cost;
    persistDrunkenSave(this.save);
    this.audio.playShuffle();
    this.addLog(`花费 ${cost} 金币重新配制酒单！`, 'info');
    this.pourNewTray();
  }

  public beginShuffle(): void {
    if (this.phase !== 'preview') return;
    this.audio.playShuffle();
    this.phase = 'shuffling';
    this.goddessSpeech = this.pickLine(GODDESS_LINES.shuffle);
    this.audio.speak(this.goddessSpeech, 'smug');
    this.onUpdate();

    setTimeout(() => {
      for (const g of this.glasses) {
        g.revealed = false;
      }
      this.shuffleArray(this.glasses);
      // Supplement 1 random basic card each tray unless curse_no_basic is active
      if (this.trayCount > 1 && !this.hasCurse('curse_no_basic')) {
        this.drawBasicCards(1);
      }
      this.cardsPlayedThisTurn = 0;
      this.phase = 'player_turn';
      this.addLog('3 杯酒已打乱！本轮将选出 2 杯饮用，随时可查看上方酒单状态。', 'info');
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
    this.addLog(`饮酒奖励：获得专属特殊卡【${TRICK_CARDS[cardId].icon} ${TRICK_CARDS[cardId].name}】！`, 'gold');
  }

  public canPlayCard(card: HandCard): boolean {
    if (this.phase !== 'player_turn') return false;
    if (this.hasCurse('curse_card_limit') && this.cardsPlayedThisTurn >= 1) return false;
    const def = TRICK_CARDS[card.cardId];
    if (def.drunkThreshold && this.playerDrunkPct < def.drunkThreshold) return false;
    const unconsumed = this.glasses.filter((g) => !g.consumed).length;
    if (def.needsTwoGlasses && unconsumed < 2) return false;
    if (def.needsGlassTarget && unconsumed < 1) return false;
    return true;
  }

  public clickHandCard(uid: number): void {
    if (this.phase !== 'player_turn') return;
    if (this.pendingCardUid === uid) {
      this.pendingCardUid = null;
      this.swapFirstGlassUid = null;
      this.onUpdate();
      return;
    }

    const card = this.hand.find((c) => c.uid === uid);
    if (!card || !this.canPlayCard(card)) return;
    const def = TRICK_CARDS[card.cardId];

    if (def.needsGlassTarget || def.needsTwoGlasses) {
      this.pendingCardUid = uid;
      this.swapFirstGlassUid = null;
      this.audio.playClick();
      this.onUpdate();
      return;
    }

    this.executeCard(card, null, null);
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
      const def = TRICK_CARDS[card.cardId];
      if (def.needsTwoGlasses) {
        if (this.swapFirstGlassUid === null) {
          this.swapFirstGlassUid = glassUid;
          this.audio.playClick();
          this.onUpdate();
          return;
        }
        if (this.swapFirstGlassUid === glassUid) {
          this.swapFirstGlassUid = null;
          this.onUpdate();
          return;
        }
        const first = this.glasses.find((g) => g.uid === this.swapFirstGlassUid) ?? null;
        this.executeCard(card, first, glass);
        return;
      }

      this.executeCard(card, glass, null);
      return;
    }

    // Normal player drink
    this.consumeGlass(glass, 'player');
    if (this.checkRoundEnd()) return;
    this.advanceAfterPlayerAction();
  }

  private executeCard(card: HandCard, target1: GlassSlot | null, target2: GlassSlot | null): void {
    const def = TRICK_CARDS[card.cardId];
    this.hand = this.hand.filter((c) => c.uid !== card.uid);
    this.pendingCardUid = null;
    this.swapFirstGlassUid = null;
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
          const eff = Math.round(target1.proof * target1.multiplier);
          this.addLog(`【透视之眼】查验结果：${DRINKS[target1.drinkId].name} (${eff}°)`, 'player');
        }
        break;
      case 'scan_all': {
        const hidden = this.glasses.filter((g) => !g.consumed && !g.revealed);
        this.shuffleArray(hidden);
        const rev = hidden.slice(0, 2);
        rev.forEach((g) => (g.revealed = true));
        this.addLog(`【灵魂窥探】揭示了 ${rev.length} 杯未知酒液！`, 'player');
        break;
      }
      case 'double_proof':
        if (target1) {
          target1.multiplier *= 2;
          target1.revealed = true; // Modifying proof reveals drink name & updated proof!
          target1.taggedBy = 'x' + target1.multiplier;
          const eff = Math.round(target1.proof * target1.multiplier);
          this.addLog(
            `【恶魔祝福】揭示【${DRINKS[target1.drinkId].name}】，烈度翻倍至 ${eff}°（x${target1.multiplier}）！`,
            'gold'
          );
        }
        break;
      case 'force_feed':
        if (target1) {
          this.addLog('【强行劝酒】你直接将这杯酒推到了女神唇边！', 'player');
          this.consumeGlass(target1, 'goddess');
          endedPlayerTurn = true;
        }
        break;
      case 'swap_glass':
        if (target1 && target2) {
          const i1 = this.glasses.indexOf(target1);
          const i2 = this.glasses.indexOf(target2);
          if (i1 >= 0 && i2 >= 0) {
            [this.glasses[i1], this.glasses[i2]] = [this.glasses[i2], this.glasses[i1]];
          }
          this.addLog('【偷梁换柱】两杯酒已悄无声息地互换位置！', 'player');
        }
        break;
      case 'dilute':
        if (target1) {
          target1.proof = Math.round(target1.proof * 0.5);
          target1.revealed = true; // Modifying proof reveals drink name & updated proof!
          target1.taggedBy = '已减半';
          const eff = Math.round(target1.proof * target1.multiplier);
          this.addLog(
            `【冰块稀释】揭示【${DRINKS[target1.drinkId].name}】，烈度减半为 ${eff}°！`,
            'player'
          );
        }
        break;
      case 'sober_pill':
        this.playerDrunk = Math.max(0, this.playerDrunk - 8);
        this.addLog('【醒酒护符】清醒了不少，自身醉意 -8°！', 'player');
        break;
      case 'shield':
        this.playerShield = true;
        this.addLog('【防醉屏障】本回合下次饮酒醉意减半！', 'player');
        break;
      case 'double_gulp':
        this.goddessDoubleGulp = true;
        this.addLog('【双杯连饮】女神本回合必须连喝 2 杯！', 'gold');
        break;
      case 'steal_card':
        this.drawBasicCards(2);
        this.addLog('【袖里乾坤】额外随机抽取了 2 张基本酒诡卡！', 'player');
        break;
      case 'amplify_all':
        for (const g of this.glasses) {
          if (!g.consumed) g.proof += 4;
        }
        this.addLog('【酒气升腾】场上所有未饮酒杯基础度数 +4°！', 'gold');
        break;
      case 'blood_toast': {
        const transfer = Math.max(6, Math.round(this.playerDrunk * 0.25));
        this.playerDrunk = Math.max(0, this.playerDrunk - transfer);
        this.goddessDrunk += Math.round(transfer * this.goddessVulnMult);
        this.goddessMood = 'flustered';
        this.addLog(`【🩸血酒共饮】转移 ${transfer}° 醉意给女神！`, 'danger');
        break;
      }
      case 'abyss_raise':
        if (target1) {
          target1.multiplier *= 3;
          target1.revealed = true;
          target1.taggedBy = 'x' + target1.multiplier;
          this.addLog(`【🩸深渊加注】【${DRINKS[target1.drinkId].name}】烈度 x3 并强制女神饮下！！`, 'danger');
          this.consumeGlass(target1, 'goddess');
          endedPlayerTurn = true;
        }
        break;
      case 'soul_shatter':
        for (const g of this.glasses) {
          if (!g.consumed) g.revealed = true;
        }
        this.goddessVulnMult = 1.5;
        this.addLog('【🩸规则撕裂】透视全场酒杯！本回合女神受到醉意 +50%！', 'danger');
        break;
    }

    if (this.checkRoundEnd()) return;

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

    if (drinker === 'player') {
      if (this.hasCurse('curse_heavy_hand') && delta >= 0) {
        delta += 3;
      }
      if (this.playerShield && delta > 0) {
        delta = Math.round(delta * 0.5);
        this.playerShield = false;
      }
      this.playerDrunk = Math.max(0, this.playerDrunk + delta);
      if (drinkDef.special === 'lust') {
        this.goddessDrunk += 4;
      } else if (drinkDef.special === 'greed') {
        this.save.coins += 25;
        persistDrunkenSave(this.save);
        this.addLog('【贪婪鎏金】触发效果，获得 +25 金币！', 'gold');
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
        `你饮下【${drinkDef.name}】，醉意 ${delta >= 0 ? '+' : ''}${delta}°（当前 ${this.playerDrunk}/${this.playerMaxDrunk}°）`,
        delta >= 12 ? 'danger' : 'player'
      );

      if (this.playerDrunk < this.playerMaxDrunk && drinkDef.grantCard) {
        this.grantSpecificCard(drinkDef.grantCard);
      }
    } else {
      if (delta > 0) {
        delta = Math.round(delta * this.goddessVulnMult);
        if (this.hasCurse('curse_goddess_resist')) {
          delta = Math.max(0, delta - 2);
        }
      }
      this.goddessDrunk = Math.max(0, this.goddessDrunk + delta);
      if (drinkDef.special === 'lust') {
        this.playerDrunk += 4;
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
    // 3选2喝: once 2 glasses (or all 3) are consumed, reveal leftover glass briefly then pour next tray of 3!
    const remaining = this.glasses.filter((g) => !g.consumed);
    if (this.consumedThisTray >= 2 || remaining.length === 0) {
      this.goddessVulnMult = 1.0;
      this.goddessPickingUid = null;
      this.goddessActionHint = '本轮 3 选 2 结束，揭晓剩余酒杯……';
      remaining.forEach((g) => (g.revealed = true));
      this.addLog('本轮 3 选 2 已饮毕，揭晓剩余酒杯后重新配酒！', 'info');
      this.phase = 'shuffling';
      this.onUpdate();
      setTimeout(() => {
        if (this.phase === 'shuffling') {
          // Every 3 trays: Goddess proposes a negative rule ("醺诡" / Femme's Curse)!
          if (this.trayCount > 0 && this.trayCount % 3 === 0) {
            const available = GODDESS_CURSE_LIST.filter((c) => !this.activeCurses.includes(c.id));
            if (available.length > 0) {
              this.pendingCurse = available[Math.floor(Math.random() * available.length)].id;
              this.goddessMood = 'yandere';
              this.goddessSpeech = '已经喝了三轮呢～现在该加一条我的「醺诡」规则咯！';
              this.audio.playForbidden();
              this.phase = 'curse_pick';
              this.onUpdate();
              return;
            }
          }
          this.pourNewTray();
        }
      }, 1450);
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
    this.activeCurses.push(this.pendingCurse);
    this.pendingCurse = null;
    this.audio.playCard();
    this.addLog(`【醺诡生效 · ${def.icon} ${def.name}】${def.desc}`, 'danger');
    this.pourNewTray();
  }

  public rerollPendingCurse(): void {
    if (this.phase !== 'curse_pick' || !this.pendingCurse) return;
    const cost = 20;
    if (this.save.coins < cost) return;
    const candidates = GODDESS_CURSE_LIST.filter(
      (c) => !this.activeCurses.includes(c.id) && c.id !== this.pendingCurse
    );
    if (candidates.length === 0) return;
    this.save.coins -= cost;
    persistDrunkenSave(this.save);
    this.pendingCurse = candidates[Math.floor(Math.random() * candidates.length)].id;
    this.audio.playShuffle();
    this.addLog(`花费 ${cost} 金币重掷了醺儿的负面规则！`, 'gold');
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

    // Step 1: Optional Goddess AI counter-card with clear pause
    if (!this.goddessCounterUsedThisTray && Math.random() < 0.3 + this.round * 0.05) {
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
        if (this.checkRoundEnd()) return;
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

    // Smart AI picks a glass and telegraphs it for 900ms before drinking!
    const revealedSafe = avail.filter((g) => g.revealed && g.proof * g.multiplier <= 8);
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
      if (this.checkRoundEnd()) return;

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

  private checkRoundEnd(): boolean {
    if (this.goddessDrunk >= this.goddessMaxDrunk) {
      this.handleRoundWin();
      return true;
    }
    if (this.playerDrunk >= this.playerMaxDrunk) {
      this.handleRoundLose();
      return true;
    }
    return false;
  }

  private showCutIn(cutIn: ExecutionCutIn, onDone: () => void): void {
    this.executionCutIn = cutIn;
    this.audio.speak(cutIn.line, cutIn.mood);
    this.onUpdate();
    if (this.cutInTimer !== null) clearTimeout(this.cutInTimer);
    this.cutInTimer = window.setTimeout(() => {
      this.executionCutIn = null;
      this.cutInTimer = null;
      onDone();
    }, 2300);
  }

  private handleRoundWin(): void {
    const excess = this.goddessDrunk - this.goddessMaxDrunk;
    const overThreshold = this.hasRelic('golden_chalice') ? 8 : 10;
    const isOverdrunk = excess >= overThreshold;

    this.streak++;
    this.save.totalWins++;
    if (this.streak > this.save.bestStreak) this.save.bestStreak = this.streak;

    let coinsEarned = 40 + this.round * 15;
    let pts = 350 + this.round * 150;
    if (isOverdrunk) {
      this.runOverdrunks++;
      this.save.totalOverdrunks++;
      coinsEarned += 45 + (this.hasRelic('golden_chalice') ? 45 : 0);
      pts += 400 + excess * 10;
      this.goddessSpeech = GODDESS_LINES.overdrunk[0];
      achievements.unlock('dg_overdrunk');
    }

    achievements.unlock('dg_first_win');
    if (this.playerDrunkPct <= 20) achievements.unlock('dg_clean_sweep');
    if (this.streak >= 3) achievements.unlock('dg_streak3');

    this.save.coins += coinsEarned;
    this.save.xp += isOverdrunk ? 50 : 30;
    if (this.save.xp >= this.save.level * 60) {
      this.save.xp -= this.save.level * 60;
      this.save.level++;
    }
    this.runScore += pts;
    this.lastWinOverdrunk = isOverdrunk;
    this.lastWinRewardCoins = coinsEarned;
    this.goddessMood = 'wasted';
    persistDrunkenSave(this.save);

    this.audio.playExecution(isOverdrunk);

    const hasAllRelics = RELICS.every((r) => this.hasRelic(r.id));
    const finishWin = () => {
      if (hasAllRelics && isOverdrunk && this.round >= 3) {
        this.triggerEnding('end_true');
        return;
      }
      if (this.usedForbiddenThisRound && this.playerDrunkPct >= 75) {
        this.triggerEnding('end_forbidden');
        return;
      }
      this.phase = 'round_win';
      this.onUpdate();
    };

    this.showCutIn(
      {
        kind: isOverdrunk ? 'overdrunk' : 'win',
        title: isOverdrunk ? '超醉斩杀 // OVERDRUNK!' : '女神醉倒 // VICTORY!',
        subtitle: isOverdrunk
          ? `醉意溢出 +${excess}°！绯月·醺儿彻底溃败！`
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

    const finishLose = () => {
      if (this.candles <= 0) {
        this.triggerEnding('end_blackout');
        return;
      }
      this.phase = 'round_lose';
      this.addLog(`你断片了！熄灭 1 根灵魂蜡烛（剩余 ${this.candles} 根）。`, 'danger');
      this.onUpdate();
    };

    this.showCutIn(
      {
        kind: 'blackout',
        title: '断片处决 // BLACKOUT!',
        subtitle: this.candles <= 0 ? '最后一根灵魂蜡烛熄灭……' : `灵魂蜡烛熄灭 1 根（剩余 ${this.candles} 根）`,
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
    this.round++;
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
      score: this.runScore,
      wins: this.streak,
      overdrunks: this.runOverdrunks,
      endingTitle: ENDINGS[id].title,
    });

    this.phase = 'ending';
    this.onUpdate();
  }

  // ===== Dark Bar Shop Purchases =====
  public buyCandleUpgrade(): boolean {
    if (this.save.maxCandlesBonus >= 3) return false;
    const cost = 70 + this.save.maxCandlesBonus * 50;
    if (this.save.coins < cost) return false;
    this.save.coins -= cost;
    this.save.maxCandlesBonus++;
    this.maxCandles = 2 + this.save.maxCandlesBonus;
    this.candles = Math.min(this.maxCandles, this.candles + 1);
    persistDrunkenSave(this.save);
    this.audio.playWin(false);
    this.onUpdate();
    return true;
  }

  public buyHandUpgrade(): boolean {
    if (this.save.maxHandBonus >= 3) return false;
    const cost = 65 + this.save.maxHandBonus * 45;
    if (this.save.coins < cost) return false;
    this.save.coins -= cost;
    this.save.maxHandBonus++;
    persistDrunkenSave(this.save);
    this.audio.playWin(false);
    this.onUpdate();
    return true;
  }

  public unlockSinDrink(id: DrinkId): boolean {
    const def = DRINKS[id];
    if (!def.unlockCost || this.save.unlockedDrinks.includes(id)) return false;
    if (this.save.coins < def.unlockCost) return false;
    this.save.coins -= def.unlockCost;
    this.save.unlockedDrinks.push(id);
    this.checkSinAchievement();
    persistDrunkenSave(this.save);
    this.audio.playWin(false);
    this.onUpdate();
    return true;
  }

  public unlockExtraCard(id: TrickCardId): boolean {
    const def = TRICK_CARDS[id];
    if (!def.unlockCost || this.save.unlockedCards.includes(id)) return false;
    if (this.save.coins < def.unlockCost) return false;
    this.save.coins -= def.unlockCost;
    this.save.unlockedCards.push(id);
    this.checkSinAchievement();
    persistDrunkenSave(this.save);
    this.audio.playWin(false);
    this.onUpdate();
    return true;
  }

  public buyRelic(id: RelicId): boolean {
    const def = RELICS.find((r) => r.id === id);
    if (!def || this.save.relics.includes(id)) return false;
    if (this.save.coins < def.cost) return false;
    this.save.coins -= def.cost;
    this.save.relics.push(id);
    if (id === 'goddess_shard') {
      this.playerMaxDrunk = 115;
    }
    if (this.save.relics.length >= RELICS.length) {
      achievements.unlock('dg_relic_all');
    }
    persistDrunkenSave(this.save);
    this.audio.playWin(true);
    this.onUpdate();
    return true;
  }

  private checkSinAchievement(): void {
    const sins = this.save.unlockedDrinks.filter((id) => DRINKS[id].isSin).length;
    const extraCards = this.save.unlockedCards.filter((id) => Boolean(TRICK_CARDS[id].unlockCost)).length;
    if (sins + extraCards >= 3) {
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
