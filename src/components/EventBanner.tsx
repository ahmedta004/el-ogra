import React from 'react';
import type { ActiveRoadEvent } from '../types/game';

interface EventBannerProps {
  activeEvent: ActiveRoadEvent;
  onChoice: (choiceId: string) => void;
}

export const EventBanner: React.FC<EventBannerProps> = ({
  activeEvent,
  onChoice,
}) => {
  const { definition, remainingSec } = activeEvent;
  const pct = Math.max(
    0,
    Math.min(100, Math.round((remainingSec / definition.durationSec) * 100))
  );

  return (
    <div className="event-banner-overlay" role="alert">
      <div className="event-banner-card">
        <div className="event-timer-bar">
          <div className="event-timer-fill" style={{ width: `${pct}%` }} />
        </div>

        <div className="event-header-row">
          <div className="event-icon-bubble">{definition.icon}</div>
          <div className="event-titles">
            <div className="event-badge-line">
              <span className="event-tag">⚡ موقف على الطريق!</span>
              <span className="event-sec">{Math.ceil(remainingSec)}ث</span>
            </div>
            <h4>{definition.title}</h4>
            <p className="event-subtitle">{definition.subtitle}</p>
          </div>
        </div>

        <blockquote className="event-quote">
          <span className="quote-speaker">{definition.speaker}:</span>{' '}
          {definition.quote}
        </blockquote>

        <div className="event-choices-row">
          {definition.choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={`event-choice-btn tone-${choice.tone}`}
              onClick={() => onChoice(choice.id)}
            >
              <span className="choice-label">{choice.label}</span>
              <span className="choice-hint">{choice.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
