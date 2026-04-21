'use client';

import { useEffect, useRef } from 'react';

import Icon from './Icon';

const PLAY_INTERVAL_MS = 900;

export default function YearSlider({
  year,
  minYear,
  maxYear,
  isPlaying,
  onYearChange,
  onTogglePlay,
}) {
  const timerRef = useRef(null);

  useEffect(() => {
    if (!isPlaying) {
      clearInterval(timerRef.current);
      return () => {};
    }
    timerRef.current = setInterval(() => {
      onYearChange((current) => {
        const next = current + 1;
        return next > maxYear ? minYear : next;
      });
    }, PLAY_INTERVAL_MS);
    return () => clearInterval(timerRef.current);
  }, [isPlaying, minYear, maxYear, onYearChange]);

  return (
    <div className="card">
      <div className="card-head" style={{ marginBottom: 10 }}>
        <div>
          <div className="card-title">Year</div>
          <div className="card-sub">Scrub across {minYear}–{maxYear}</div>
        </div>
      </div>
      <div className="year-slider-row">
        <button
          type="button"
          className="play-btn"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          <Icon name={isPlaying ? 'pause' : 'play'} size={14} />
        </button>
        <input
          type="range"
          className="tf-range"
          min={minYear}
          max={maxYear}
          step={1}
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
        />
        <div>
          <span className="year-readout">{year}</span>
          {year === maxYear && <span className="year-ytd">YTD</span>}
        </div>
      </div>
    </div>
  );
}
