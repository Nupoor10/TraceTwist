import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import "./splash.css";
import { Gamepad2, Pencil, PencilSparkles, Images, Trophy, Flame } from 'lucide-react';
import { useInit } from './hooks/useInit';
import { Gallery } from './gallery'; 
import { Leaderboard } from './leaderboard';


export const Splash = () => {
  const [loadingCanvas, setLoadingCanvas] = useState(false);
  const [showGallery, setShowGallery] = useState(false); 
  const { loading: initLoading, data: initData } = useInit();
  const [showLeaderboard, setShowLeaderboard] = useState(false); 

  const enterGameMode = (e: any) => {
    setLoadingCanvas(true);
    try {
      requestExpandedMode(e.nativeEvent, 'game');
    } catch (err) {
      console.error('Failed to trigger expanded frame:', err);
      setLoadingCanvas(false);
    }
  };

  if (showGallery && initData?.outlineId) {
    return <Gallery outlineId={initData.outlineId} onBack={() => setShowGallery(false)} />;
  }

  if (showLeaderboard) {
    return <Leaderboard onBack={() => setShowLeaderboard(false)} />;
  }

  return (
    <div className="landing-page">
      <div className="landing-card">
        <h1 className="landing-title">
          <span className="title">Trace</span>
          <span className="title">Twist</span>
          <span className="icon"><PencilSparkles size={20} color="#ef4444" /></span>
        </h1>

        {!initLoading && initData && (
          <div className="user-badge-container">
           
            {/* Level & XP Badge */}
            <div className="badge-item">
              👤 u/{initData.username} | Lvl {initData.userLevel} ({initData.userXp} XP)
            </div>

            {/* Streak Badge */}
            {initData.userStreak > 0 && (
              <div 
                className="badge-streak" 
                title={`Day ${initData.userStreak} Streak! (+${Math.round((initData.userStreak >= 5 ? 1.5 : 1 + (initData.userStreak - 1) * 0.1) * 100)}% XP)`}
              >
                <Flame size={16} color="#ea580c" />
                {initData.userStreak}
              </div>
            )}
           
          </div>
        )}

        {initLoading ? (
          <p className="landing-description">Connecting to server...</p>
        ) : (
          <>
            <p className="landing-description">
              {initData?.hasOutline
                ? `Can you reinvent this trace by u/${initData.outlineAuthor}?`
                : "Can you reinvent the trace?"}
            </p>

            {loadingCanvas ? (
              <p className="loading-text">Loading Arena...</p>
            ) : (
              <div className="landing-actions">
                {!initData?.hasOutline ? (
                  <button className="tool-btn" onClick={enterGameMode}>
                    <span className="icon"><Pencil size={20} color="#3533d3" /></span>
                    Create Outline
                  </button>
                ) : (
                  <>
                    <button className="tool-btn" onClick={enterGameMode}>
                      <span className="icon"><Gamepad2 size={20} color="#11471f" /></span>
                      Play Community Trace
                    </button>
                    <button className="tool-btn" onClick={() => setShowGallery(true)}>
                      <span className="icon"><Images size={20} color="#87c4ff" /></span>
                      View Submissions
                    </button>
                  </>
                )}
              </div>
            )}

            <button className="tool-btn" onClick={() => setShowLeaderboard(true)} style={{ width: '100%' }}>
              <span className="icon"><Trophy size={20} color="#eab308" /></span>
              View Leaderboards
            </button>
          </>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <Splash />
);