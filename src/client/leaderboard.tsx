import { useEffect, useState } from "react";
import { Trophy, Star, ArrowLeft } from "lucide-react";
import type { LeaderboardResponse, LeaderboardEntry } from "../shared/api";
import "./leaderboard.css";

export const Leaderboard = ({ onBack }: { onBack: () => void }) => {
  const [weekly, setWeekly] = useState<LeaderboardEntry[]>([]);
  const [hallOfFame, setHallOfFame] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'weekly' | 'hof'>('weekly');

  useEffect(() => {
    const fetchLeaderboards = async () => {
      try {
        const res = await fetch('/api/leaderboards');
        const data: LeaderboardResponse = await res.json();
        if (data.success) {
          setWeekly(data.weekly);
          setHallOfFame(data.hallOfFame);
        }
      } catch (err) {
        console.error("Failed to load leaderboards", err);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboards();
  }, []);

  const renderList = (list: LeaderboardEntry[], scoreLabel: string) => {
    if (list.length === 0) return <p style={{ color: '#4a628a', textAlign: 'center', marginTop: '20px', fontWeight: 600 }}>No scores yet. Start drawing!</p>;

    return (
      <div className="leaderboard-list">
        {list.map((entry, index) => (
          <div 
            key={entry.username} 
            className={`leaderboard-row ${index === 0 ? 'gold-medal' : ''}`}
          >
            <div className="rank-wrapper">
              <span className="rank-num">#{index + 1}</span>
              <span className="username-txt">u/{entry.username}</span>
            </div>
            <div className="score-badge">
              {entry.score} {scoreLabel}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="main-container">
      <div className="header-container">
        <button className="tool-btn" onClick={onBack} style={{ padding: '10px' }}>
          <ArrowLeft size={24} />
        </button>
        <h1 className="header-title">Leaderboards</h1>
      </div>

      <div className="tabs-container">
        <button
          className="tool-btn tab-btn"
          onClick={() => setActiveTab('weekly')}
          style={{ backgroundColor: activeTab === 'weekly' ? '#87c4ff' : 'white' }}
        >
          <Trophy size={18} /> Weekly XP
        </button>
        <button
          className="tool-btn tab-btn"
          onClick={() => setActiveTab('hof')}
          style={{ backgroundColor: activeTab === 'hof' ? '#87c4ff' : 'white' }}
        >
          <Star size={18} /> Hall of Fame
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#4a628a', textAlign: 'center', fontWeight: 600, marginTop: '24px' }}>Fetching scores...</p>
      ) : (
        activeTab === 'weekly'
          ? renderList(weekly, 'XP')
          : renderList(hallOfFame, 'Twists')
      )}
    </div>
  );
};