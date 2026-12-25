import { achievements } from '../../hub/achievements';
import { TavernAudio } from './audio';
import { DRINKS, ENDINGS, GODDESS_LINES, RELICS, TRICK_CARDS } from './data';
import { persistDrunkenSave, recordDrunkenRun, unlockEnding } from './save';
import {
  DrinkId,
  DrunkenSaveData,
  DuelPhase,
  EndingId,
  GlassSlot,
  GoddessMood,
  HandCard,
  RelicId,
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
  public playerMaxDrunk = 100;
  public goddessDrunk = 0;
  public goddessMaxDrunk = 100;

  public playerShield = false;
  public goddessDoubleGulp = false;
  public goddessVulnMult = 1.0;
  public freeRerolls = 0;

  public glasses: GlassSlot[] = [];
  public hand: HandCard[] = [];
  public pendingCardUid: number | null = null;
  public swapFirstGlassUid: number | null = null;

  public goddessMood: GoddessMood = 'smug';
  public goddessSpeech = GODDESS_LINES.intro[0];
  public lastWinOverdrunk = false;
  public lastWinRewardCoins = 0;
  public activeEnding: EndingId | null = null;
  public logs: LogEntry[] = [];

  private nextUid = 1;
  private goddessCounterUsedThisTray = false;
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

  public get maxHandSize(): number {
    return 4 + this.save.maxHandBonus;
  }

  public get playerDrunkPct(): number {
    return Math.min(150, Math.round((this.playerDrunk / this.playerMaxDrunk) * 100));
  }

  public get goddessDrunkPct(): number {
    return Math.min(150, Math.round((this.goddessDrunk / this.goddessMaxDrunk) * 100));
  }

  public startNewRun(): void {
    this.round = 1;
    this.streak = 0;
    this.runScore = 0;
    this.runOverdrunks = 0;
    this.maxCandles = 2 + this.save.maxCandlesBonus;
    this.candles = this.maxCandles;
    this.playerMaxDrunk = 100 + (this.hasRelic('goddess_shard') ? 15 : 0);
    this.logs = [];
    this.activeEnding = null;
    this.startRound();
  }

  public startRound(): void {
    this.playerDrunk = 0;
    this.goddessDrunk = 0;
    this.goddessMaxDrunk = 100 + (this.round - 1) * 18;
    this.playerShield = false;
    this.goddessDoubleGulp = false;
    this.goddessVulnMult = 1.0;
    this.usedForbiddenThisRound = false;
    this.cardsPlayedThisTurn = 0;
    this.pendingCardUid = null;
    this.swapFirstGlassUid = null;
    this.freeRerolls = this.hasRelic('silver_opener') ? 1 : 0;
    this.hand = [];
    this.goddessMood = 'smug';
    this.goddessSpeech = this.pickLine(GODDESS_LINES.intro);

    const initDraw = 3 + (this.hasRelic('silver_opener') ? 1 : 0);
    this.drawCards(initDraw);
    this.addLog(`第 ${this.round} 轮拼酒开始！女神醉意上限 ${this.goddessMaxDrunk}°`, 'gold');
    this.pourNewTray();
  }

  public pourNewTray(): void {
    const count = this.round >= 3 ? 5 : 4;
    const pool = this.save.unlockedDrinks;
    const picked: DrinkId[] = [];

    // Guarantee at least 1 safe/low drink and 1 heavy drink for real strategy!
    picked.push(Math.random() < 0.7 ? 'water' : 'ale');
    const heavies = pool.filter((id) => DRINKS[id].proof >= 40);
    picked.push(heavies[Math.floor(Math.random() * heavies.length)] ?? 'hellfire');

    while (picked.length < count) {
      picked.push(pool[Math.floor(Math.random() * pool.length)]);
    }

    this.glasses = picked.map((drinkId) => ({
      uid: this.nextUid++,
      drinkId,
      proof: DRINKS[drinkId].proof,
      multiplier: 1,
      revealed: true, // Visible during preview
      consumed: false,
    }));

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
      this.addLog('使用免费重调重新配制酒单！', 'info');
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
    this.onUpdate();

    setTimeout(() => {
      // Hide and shuffle glasses
      for (const g of this.glasses) {
        g.revealed = false;
      }
      this.shuffleArray(this.glasses);
      this.drawCards(2);
      this.cardsPlayedThisTurn = 0;
      this.phase = 'player_turn';
      this.addLog('酒杯已打乱！请打出酒诡卡或选择一杯饮下。', 'info');
      this.onUpdate();
    }, 620);
  }

  private drawCards(count: number): void {
    const pool = this.save.unlockedCards;
    for (let i = 0; i < count; i++) {
      if (this.hand.length >= this.maxHandSize) break;
      const cardId = pool[Math.floor(Math.random() * pool.length)];
      this.hand.push({ uid: this.nextUid++, cardId });
    }
  }

  public canPlayCard(card: HandCard): boolean {
    if (this.phase !== 'player_turn') return false;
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
          this.addLog(`【透视之眼】查验结果：${DRINKS[target1.drinkId].name} (${target1.proof * target1.multiplier}°)`, 'player');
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
          target1.taggedBy = 'x' + target1.multiplier;
          this.addLog(`【恶魔祝福】目标酒杯烈度翻倍（当前倍率 x${target1.multiplier}）！`, 'gold');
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
          target1.taggedBy = '已稀释';
          this.addLog('【冰块稀释】目标酒杯度数减半！', 'player');
        }
        break;
      case 'sober_pill':
        this.playerDrunk = Math.max(0, this.playerDrunk - 20);
        this.addLog('【醒酒护符】清醒了不少，自身醉意 -20°！', 'player');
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
        this.drawCards(2);
        this.addLog('【袖里乾坤】额外抽取了 2 张酒诡卡！', 'player');
        break;
      case 'amplify_all':
        for (const g of this.glasses) {
          if (!g.consumed) g.proof += 12;
        }
        this.addLog('【酒气升腾】场上所有未饮酒杯烈度 +12°！', 'gold');
        break;
      case 'blood_toast': {
        const transfer = Math.max(12, Math.round(this.playerDrunk * 0.35));
        this.playerDrunk = Math.max(0, this.playerDrunk - transfer);
        this.goddessDrunk += Math.round(transfer * this.goddessVulnMult);
        this.goddessMood = 'flustered';
        this.addLog(`【🩸血酒共饮】转移 ${transfer}° 醉意给女神！`, 'danger');
        break;
      }
      case 'abyss_raise':
        if (target1) {
          target1.multiplier *= 3;
          target1.taggedBy = 'x' + target1.multiplier;
          this.addLog('【🩸深渊加注】酒杯烈度 x3 并强制女神饮下！！', 'danger');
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

  private consumeGlass(glass: GlassSlot, drinker: 'player' | 'goddess'): void {
    glass.consumed = true;
    glass.revealed = true;
    glass.consumedBy = drinker;

    const drinkDef = DRINKS[glass.drinkId];
    let delta = Math.round(glass.proof * glass.multiplier);

    if (drinker === 'player') {
      if (this.playerShield && delta > 0) {
        delta = Math.round(delta * 0.5);
        this.playerShield = false;
      }
      this.playerDrunk = Math.max(0, this.playerDrunk + delta);
      if (drinkDef.special === 'lust') {
        this.goddessDrunk += 14;
      } else if (drinkDef.special === 'greed') {
        this.save.coins += 30;
        persistDrunkenSave(this.save);
        this.addLog('【贪婪鎏金】触发效果，获得 +30 金币！', 'gold');
      }

      if (delta >= 30) {
        this.audio.playHeavyHit();
        this.goddessMood = 'yandere';
        this.goddessSpeech = this.pickLine(GODDESS_LINES.playerHeavy);
      } else {
        this.audio.playClink();
        this.goddessSpeech = this.pickLine(GODDESS_LINES.playerSafe);
      }
      this.addLog(
        `你饮下【${drinkDef.name}】，醉意 ${delta >= 0 ? '+' : ''}${delta}°（当前 ${this.playerDrunk}/${this.playerMaxDrunk}°）`,
        delta >= 26 ? 'danger' : 'player'
      );
    } else {
      if (delta > 0) {
        delta = Math.round(delta * this.goddessVulnMult);
      }
      this.goddessDrunk = Math.max(0, this.goddessDrunk + delta);
      if (drinkDef.special === 'lust') {
        this.playerDrunk += 14;
      }

      if (delta >= 32) {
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
        delta >= 30 ? 'gold' : 'goddess'
      );
    }
  }

  private advanceAfterPlayerAction(): void {
    const remaining = this.glasses.filter((g) => !g.consumed);
    if (remaining.length === 0) {
      this.goddessVulnMult = 1.0;
      this.pourNewTray();
      return;
    }

    this.phase = 'goddess_turn';
    this.onUpdate();

    setTimeout(() => {
      if (this.phase !== 'goddess_turn') return;
      this.runGoddessTurn();
    }, 680);
  }

  private advanceAfterGoddessForced(): void {
    const remaining = this.glasses.filter((g) => !g.consumed);
    this.goddessVulnMult = 1.0;
    if (remaining.length === 0) {
      this.pourNewTray();
    } else {
      this.phase = 'player_turn';
      this.onUpdate();
    }
  }

  private runGoddessTurn(): void {
    const remaining = this.glasses.filter((g) => !g.consumed);
    if (remaining.length === 0) {
      this.goddessVulnMult = 1.0;
      this.pourNewTray();
      return;
    }

    // Goddess AI counter-card chance (creates real psychological pressure!)
    if (!this.goddessCounterUsedThisTray && Math.random() < 0.36 + this.round * 0.06) {
      this.goddessCounterUsedThisTray = true;
      const roll = Math.random();
      this.goddessSpeech = this.pickLine(GODDESS_LINES.goddessCounter);
      if (roll < 0.38 && remaining.length >= 2) {
        // Re-shuffle & conceal!
        remaining.forEach((g) => (g.revealed = false));
        this.shuffleArray(this.glasses);
        this.audio.playShuffle();
        this.addLog('【女神诡术 · 暗夜重洗】绯月·醺儿打乱并遮蔽了剩余酒杯！', 'danger');
      } else if (roll < 0.72) {
        const pick = remaining[Math.floor(Math.random() * remaining.length)];
        pick.proof += 12;
        this.audio.playCard();
        this.addLog('【女神诡术 · 魔焰加烈】她偷偷给某杯酒加了 +12° 烈度！', 'danger');
      } else {
        this.playerDrunk += 8;
        this.audio.playHeavyHit();
        this.addLog('【女神诡术 · 魅惑微醺】浓郁酒香扑面而来，你醉意 +8°！', 'danger');
        if (this.checkRoundEnd()) return;
      }
    }

    // Smart AI glass selection: avoids revealed high-proof glasses if safer options exist!
    const gulps = this.goddessDoubleGulp ? 2 : 1;
    this.goddessDoubleGulp = false;

    for (let k = 0; k < gulps; k++) {
      const avail = this.glasses.filter((g) => !g.consumed);
      if (avail.length === 0) break;

      const revealedSafe = avail.filter((g) => g.revealed && g.proof * g.multiplier <= 15);
      const hidden = avail.filter((g) => !g.revealed);
      let chosen: GlassSlot;
      if (revealedSafe.length > 0) {
        chosen = revealedSafe[0];
      } else if (hidden.length > 0) {
        chosen = hidden[Math.floor(Math.random() * hidden.length)];
      } else {
        // All revealed: pick lowest proof
        avail.sort((a, b) => a.proof * a.multiplier - b.proof * b.multiplier);
        chosen = avail[0];
      }

      this.consumeGlass(chosen, 'goddess');
      if (this.checkRoundEnd()) return;
    }

    this.goddessVulnMult = 1.0;
    const left = this.glasses.filter((g) => !g.consumed);
    if (left.length === 0) {
      this.pourNewTray();
    } else {
      this.cardsPlayedThisTurn = 0;
      this.phase = 'player_turn';
      this.onUpdate();
    }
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

  private handleRoundWin(): void {
    const excess = this.goddessDrunk - this.goddessMaxDrunk;
    const overThreshold = this.hasRelic('golden_chalice') ? 12 : 15;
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

    this.audio.playWin(isOverdrunk);

    // Check immediate True Ending or Forbidden Secret Ending
    const hasAllRelics = RELICS.every((r) => this.hasRelic(r.id));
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
  }

  private handleRoundLose(): void {
    this.candles--;
    this.audio.playLose();
    this.goddessMood = 'yandere';

    if (this.candles <= 0) {
      this.triggerEnding('end_blackout');
      return;
    }

    this.phase = 'round_lose';
    this.addLog(`你断片了！熄灭 1 根灵魂蜡烛（剩余 ${this.candles} 根）。`, 'danger');
    this.onUpdate();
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
