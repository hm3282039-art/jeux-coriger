import { createContext, useContext, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';

const SlipContext = createContext(null);

export function SlipProvider({ children }) {
  const [items, setItems] = useState([]);
  const [stakeEUR, setStakeEUR] = useState('10');
  const [placing, setPlacing] = useState(false);
  const [message, setMessage] = useState(null);
  const { setBalanceCents } = useAuth();

  const toggle = (item) => {
    setMessage(null);
    setItems((prev) => {
      const exists = prev.find((i) => i.selectionId === item.selectionId);
      if (exists) return prev.filter((i) => i.selectionId !== item.selectionId);
      const withoutSameMatch = prev.filter((i) => i.matchId !== item.matchId);
      return [...withoutSameMatch, item];
    });
  };

  const remove = (selectionId) => setItems((prev) => prev.filter((i) => i.selectionId !== selectionId));
  const clear = () => { setItems([]); setMessage(null); };

  const totalOdds = items.reduce((acc, i) => acc * Number(i.odds || 1), 1);
  const stakeCents = Math.round(Number(stakeEUR || 0) * 100);
  const potentialWinCents = Math.round(stakeCents * totalOdds);

  const place = async () => {
    if (!items.length || stakeCents <= 0) return;
    setPlacing(true);
    setMessage(null);
    try {
      const hasLive = items.some((i) => i.matchStatus === 'live');
      const res = await api('/bets', {
        method: 'POST',
        body: JSON.stringify({
          type: items.length === 1 ? (hasLive ? 'live' : 'single') : 'combo',
          stakeCents,
          selections: items.map((i) => ({
            matchId: i.matchId,
            marketId: i.marketId,
            selectionId: i.selectionId,
          })),
        }),
      });
      setBalanceCents(res.balanceCents);
      setItems([]);
      setMessage({ type: 'ok', text: `Pari #${res.betId} validé ! Gain potentiel : ${(res.potentialWinCents / 100).toFixed(2)} €` });
    } catch (e) {
      setMessage({ type: 'err', text: `Erreur : ${e.message}` });
    } finally {
      setPlacing(false);
    }
  };

  return (
    <SlipContext.Provider value={{ items, stakeEUR, setStakeEUR, totalOdds, potentialWinCents, placing, message, toggle, remove, clear, place }}>
      {children}
    </SlipContext.Provider>
  );
}

export function useSlip() {
  return useContext(SlipContext);
}
