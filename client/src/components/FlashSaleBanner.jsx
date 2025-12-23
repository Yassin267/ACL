import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './FlashSaleBanner.css';

const FlashSaleBanner = ({ events = [] }) => {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(true);
  
  // Find flash sale events
  const flashSaleEvents = events.filter(e => e.isFlashSale);
  
  if (flashSaleEvents.length === 0 || !isVisible) {
    return null;
  }

  const handleClick = () => {
    // Navigate to first flash sale event or events page with filter
    if (flashSaleEvents.length === 1) {
      navigate(`/events/${flashSaleEvents[0]._id}`);
    } else {
      // Scroll to events or show flash sale filter
      const flashSaleSection = document.querySelector('.flash-sale-event');
      if (flashSaleSection) {
        flashSaleSection.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <div className="flash-sale-banner" onClick={handleClick}>
      <div className="flash-sale-content">
        <span className="flash-icon">⚡</span>
        <span className="flash-text">
          <strong>FLASH SALE!</strong> {flashSaleEvents.length === 1 
            ? `"${flashSaleEvents[0].title}" - Registration closing soon!` 
            : `${flashSaleEvents.length} events with 20% OFF - Registration closing soon!`
          }
        </span>
        <span className="flash-discount">20% OFF</span>
        <span className="flash-icon">⚡</span>
      </div>
      <button 
        className="flash-close" 
        onClick={(e) => { e.stopPropagation(); setIsVisible(false); }}
        title="Dismiss"
      >
        ×
      </button>
    </div>
  );
};

export default FlashSaleBanner;
