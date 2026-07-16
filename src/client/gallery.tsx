import { useEffect, useState } from "react";
import { Heart, ArrowLeft, X } from "lucide-react";
import type { TwistItem, GetGalleryResponse } from "../shared/api";
import "./gallery.css";

// Note: Standardized layout values cleanly managed via classNames.
export const Gallery = ({ outlineId, onBack }: { outlineId: string, onBack: () => void }) => {
  const [twists, setTwists] = useState<TwistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [votedTwists, setVotedTwists] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchGallery = async () => {
      try {
        const res = await fetch(`/api/get-gallery?outlineId=${outlineId}`);
        const data: GetGalleryResponse = await res.json();
        if (data.success) setTwists(data.twists);
      } catch (err) {
        console.error("Failed to load gallery", err);
      } finally {
        setLoading(false);
      }
    };
    fetchGallery();
  }, [outlineId]);

  const handleUpvote = async (twistId: string) => {
    if (votedTwists.has(twistId)) return;

    const newVoted = new Set(votedTwists).add(twistId);
    setVotedTwists(newVoted);
    setTwists(twists.map(t => t.id === twistId ? { ...t, upvotes: t.upvotes + 1 } : t));

    try {
      const res = await fetch('/api/upvote-twist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ twistId }),
      });
      const data = await res.json();
     
      if (!data.success) {
        setTwists(twists.map(t => t.id === twistId ? { ...t, upvotes: Math.max(0, t.upvotes - 1) } : t));
      }
    } catch (err) {
      console.error("Upvote failed", err);
    }
  };

  return (
    <div className="main-container">
     
      {/* HEADER */}
      <div className="header-container">
        <button className="tool-btn" onClick={onBack}>
          <ArrowLeft size={20} />
        </button>
        <h2 className="header-title">Community Twists</h2>
      </div>

      {/* GALLERY GRID */}
      {loading ? (
        <p style={{ color: '#4a628a', fontWeight: 600, textAlign: 'center', marginTop: '20px' }}>Loading gallery...</p>
      ) : twists.length === 0 ? (
        <p style={{ color: '#4a628a', fontWeight: 600, textAlign: 'center', marginTop: '20px' }}>No twists yet! Be the first to reinvent this trace.</p>
      ) : (
        <div className="gallery-grid">
          {twists.map((twist) => (
            <div key={twist.id} className="gallery-card">
             
              {/* THUMBNAIL (Clickable) */}
              <div
                onClick={() => setSelectedImage(twist.imageUrl)}
                className="gallery-thumbnail-wrapper"
              >
                <img
                  src={twist.imageUrl}
                  alt="User Twist"
                  className="gallery-thumbnail-img"
                  loading="lazy"
                />
              </div>
             
              {/* DETAILS & ACTIONS */}
              <div className="card-footer">
                <span className="author-tag">
                  u/{twist.author}
                </span>
               
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    className="tool-btn"
                    onClick={() => handleUpvote(twist.id)}
                    style={{ padding: '4px 8px', gap: '4px', opacity: votedTwists.has(twist.id) ? 0.7 : 1 }}
                    disabled={votedTwists.has(twist.id)}
                  >
                    <Heart size={14} color={votedTwists.has(twist.id) ? "#ef4444" : "#4a628a"} fill={votedTwists.has(twist.id) ? "#ef4444" : "none"} />
                    <span style={{ fontWeight: 700, fontSize: '12px' }}>{twist.upvotes}</span>
                  </button>
                </div>
              </div>

            </div>
          ))}
        </div>
      )}

      {/* FULLSCREEN MODAL */}
      {selectedImage && (
        <div className="modal-overlay" onClick={() => setSelectedImage(null)}>
          <button
            onClick={() => setSelectedImage(null)}
            className="tool-btn modal-close-btn"
          >
            <X size={20} color="#1a2b4c" />
          </button>
         
          <div className="modal-content-wrapper">
             <img
               src={selectedImage}
               alt="Full Twist"
               className="modal-img"
               onClick={(e) => e.stopPropagation()} // stop close on image tap
             />
          </div>
        </div>
      )}

    </div>
  );
};