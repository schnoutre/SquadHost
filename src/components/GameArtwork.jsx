import React, { useState } from 'react';

export default function GameArtwork({ bannerUrl, emoji = '🎮', accent = '#6366f1', name, className = 'h-32' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (bannerUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-bg-800 ${className}`}>
        <img
          src={bannerUrl}
          alt={name}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg-900 via-bg-900/20 to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center ${className}`}
      style={{
        background: `linear-gradient(135deg, ${accent}40 0%, #111625 85%)`,
      }}
    >
      <div
        className="absolute -right-6 -top-6 w-28 h-28 rounded-full blur-2xl opacity-40"
        style={{ backgroundColor: accent }}
      />
      <span className="text-5xl drop-shadow-lg select-none">{emoji}</span>
      <div className="absolute inset-0 bg-gradient-to-t from-bg-900/90 via-transparent to-transparent" />
    </div>
  );
}
