import React, { useState } from 'react';
import { Check, Flame, Play, Sparkles, Ticket, Trophy } from 'lucide-react';
import { CARDS, type CardId } from '../data/cards';
import { BASE_DAILY_FREE_MATCHES, DAILY_STREAK_LABELS, MATCH_MODES } from '../data/catalog';
import { formatFiat, formatQty, pxcToFiat } from '../data/regions';
import { formatRecipe, recipeToPxc, useWallet } from '../state/walletStore';

interface MatchesPanelProps {
  onNotify: (ok: boolean, msg: string) => void;
}

export const MatchesPanel: React.FC<MatchesPanelProps> = ({ onNotify }) => {
  const {
    state,
    region,
    canClaimDaily,
    bonusDailyMatches,
    claimDailyLogin,
    playMatch,
    clearMatchOutcome,
    setActiveCard,
  } = useWallet();

  const [payCardId, setPayCardId] = useState<CardId>(
    state.cards['ember-pocket'].subscribed ? 'ember-pocket' : state.activeCardId
  );
  const [preferFree, setPreferFree] = useState(true);

  const subscribedCards = CARDS.filter((c) => state.cards[c.id].subscribed);
  const selectedDef = CARDS.find((c) => c.id === payCardId) || CARDS[0];
  const winRate = state.matchesPlayed > 0 ? Math.round((state.matchesWon / state.matchesPlayed) * 100) : 0;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em' }}>Matches &amp; Daily</h2>
          <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 2 }}>
            {state.matchesWon}W – {state.matchesPlayed - state.matchesWon}L ({winRate}%) · Day {state.simDay}
          </div>
        </div>
        <span className="tag ok" style={{ fontSize: 12, padding: '6px 12px' }}>
          <Ticket size={13} /> {state.freeMatchTickets} Free
        </span>
      </div>

      {/* Daily Login 7-Day Streak (strictly 3 free matches only per login!) */}
      <div className="panel-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Flame size={15} color="#fb923c" /> Daily Login Rewards
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 2 }}>
              Each login grants <strong>{BASE_DAILY_FREE_MATCHES} free matches only</strong>
              {bonusDailyMatches > 0 ? ` (+${bonusDailyMatches} from active card perk)` : ''}.
            </div>
          </div>
          {canClaimDaily ? (
            <button
              type="button"
              className="daily-claim-btn"
              onClick={() => {
                const res = claimDailyLogin();
                onNotify(res.ok, res.message);
              }}
            >
              <Sparkles size={12} style={{ marginRight: 4, verticalAlign: -1 }} />
              Claim +{BASE_DAILY_FREE_MATCHES + bonusDailyMatches}
            </button>
          ) : (
            <span className="tag ok"><Check size={11} /> Claimed</span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
          {DAILY_STREAK_LABELS.map((lbl, i) => {
            const dayNum = i + 1;
            const done = dayNum <= state.streakDays;
            const isNext = canClaimDaily && dayNum === (state.streakDays % 7) + 1;
            return (
              <div
                key={lbl}
                style={{
                  padding: '7px 2px',
                  borderRadius: 11,
                  textAlign: 'center',
                  background: done
                    ? 'rgba(28, 224, 140, 0.16)'
                    : isNext
                      ? 'rgba(249, 115, 22, 0.18)'
                      : 'rgba(255, 255, 255, 0.035)',
                  border: `1px solid ${
                    done ? 'rgba(28,224,140,0.4)' : isNext ? 'rgba(249,115,22,0.5)' : 'var(--border)'
                  }`,
                }}
              >
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>D{dayNum}</div>
                <div style={{ fontSize: 12, fontWeight: 800, color: done ? 'var(--jade)' : '#fff', marginTop: 2 }}>
                  {done ? '✓' : `${BASE_DAILY_FREE_MATCHES}×`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Latest match outcome banner */}
      {state.lastMatchOutcome && (
        <div
          className="panel-card"
          style={{
            background: state.lastMatchOutcome.won
              ? 'linear-gradient(135deg, rgba(28,224,140,0.16), rgba(16,20,24,0.92))'
              : 'linear-gradient(135deg, rgba(244,63,94,0.14), rgba(16,20,24,0.92))',
            borderColor: state.lastMatchOutcome.won ? 'rgba(28,224,140,0.45)' : 'rgba(244,63,94,0.4)',
            padding: 13,
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 800, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Trophy size={15} color={state.lastMatchOutcome.won ? '#22d38a' : '#fb923c'} />
              {state.lastMatchOutcome.modeName} — {state.lastMatchOutcome.won ? 'VICTORY!' : 'FINISHED'}
            </span>
            <button type="button" className="section-link" onClick={clearMatchOutcome}>
              Dismiss
            </button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
            Entry: {state.lastMatchOutcome.entryLabel} · Payout:{' '}
            <strong style={{ color: '#fff' }}>+{formatRecipe(state.lastMatchOutcome.reward)}</strong> (
            {formatFiat(pxcToFiat(state.lastMatchOutcome.rewardPxc, region, state.pricingMode), region)})
          </div>
        </div>
      )}

      {/* Entry payment card picker + free ticket toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <select
          className="swap-select"
          value={payCardId}
          onChange={(e) => {
            const cid = e.target.value as CardId;
            setPayCardId(cid);
            setActiveCard(cid);
          }}
        >
          {subscribedCards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.matchDiscountPct > 0 ? `-${c.matchDiscountPct * 100}%` : '0% off'})
            </option>
          ))}
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-dim)', cursor: 'pointer' }}>
          <input type="checkbox" checked={preferFree} onChange={(e) => setPreferFree(e.target.checked)} />
          Use free tickets first
        </label>
      </div>

      {/* 5 Match modes */}
      <div className="row-list" style={{ gap: 9 }}>
        {MATCH_MODES.map((m) => {
          const canUseFree = m.freeTicketsCost !== null && state.freeMatchTickets >= m.freeTicketsCost;
          const willUseFree = preferFree && canUseFree;
          const discountedEntry =
            m.entryCost.PXC && selectedDef.matchDiscountPct > 0
              ? { ...m.entryCost, PXC: Math.round(m.entryCost.PXC * (1 - selectedDef.matchDiscountPct) * 100) / 100 }
              : m.entryCost;

          return (
            <div key={m.id} className="panel-card" style={{ padding: 13, gap: 9 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14.5, fontWeight: 800 }}>{m.name}</span>
                    <span className="tag" style={{ color: m.accent, borderColor: `${m.accent}55` }}>{m.badge}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 2 }}>{m.subtitle}</div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Win prize</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--jade)' }}>+{formatRecipe(m.winReward)}</div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                  Entry:{' '}
                  <strong style={{ color: '#fff' }}>
                    {willUseFree
                      ? `${m.freeTicketsCost} Free Ticket${m.freeTicketsCost! > 1 ? 's' : ''}`
                      : formatRecipe(discountedEntry)}
                  </strong>
                  {!willUseFree && (
                    <span style={{ color: 'var(--text-muted)' }}>
                      {' '}
                      ({formatFiat(pxcToFiat(recipeToPxc(discountedEntry), region, state.pricingMode), region)})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="pill-btn-white"
                  style={{ height: 33, padding: '0 14px', fontSize: 12 }}
                  onClick={() => {
                    const res = playMatch({ modeId: m.id, cardId: payCardId, useFreeTickets: willUseFree });
                    onNotify(res.ok, res.message);
                  }}
                >
                  <Play size={12} fill="#08080a" /> {willUseFree ? 'Enter Free' : 'Enter'}
                </button>
              </div>
              {formatQty(selectedDef.matchDiscountPct * 100) !== '0' && !willUseFree && m.entryCost.PXC && (
                <div style={{ fontSize: 10.5, color: 'var(--jade)', marginTop: -4 }}>
                  {selectedDef.name} saves {selectedDef.matchDiscountPct * 100}% on PXC entry
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
};
