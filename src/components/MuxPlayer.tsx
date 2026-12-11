import React, { useEffect, useRef } from 'react';

interface MuxPlayerProps {
  playbackId: string;
  thumbnailUrl?: string;
  title?: string;
  onDurationChange?: (duration: number) => void;
  onViewTracked?: () => void;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'mux-player': MuxPlayerElement;
    }
  }
}

interface MuxPlayerElement extends React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> {
  'playback-id'?: string;
  'poster'?: string;
  'metadata-video-title'?: string;
  'stream-type'?: string;
  'controls'?: boolean;
  'preload'?: 'none' | 'metadata' | 'auto';
  ref?: React.Ref<HTMLElement>;
}

export default function MuxPlayer({
  playbackId,
  thumbnailUrl,
  title,
  onDurationChange,
  onViewTracked,
}: MuxPlayerProps) {
  const playerRef = useRef<HTMLElement>(null);
  const hasTrackedView = useRef(false);

  useEffect(() => {
    // Player script is pre-loaded in App.tsx, just check if it's ready
    if (typeof (window as any).MuxPlayer === 'undefined') {
      // Script not yet loaded, wait a bit and try again
      const timer = setTimeout(() => {
        // Script should be loaded now
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!playerRef.current) return;

    const player = playerRef.current as any;

    const handlePlay = () => {
      if (!hasTrackedView.current && onViewTracked) {
        hasTrackedView.current = true;
        onViewTracked();
      }
    };

    const handleDurationChange = () => {
      if (onDurationChange && player.duration) {
        onDurationChange(player.duration);
      }
    };

    const handleLoadedmetadata = () => {
      if (onDurationChange && player.duration) {
        onDurationChange(player.duration);
      }
    };

    if (player.addEventListener) {
      player.addEventListener('play', handlePlay);
      player.addEventListener('durationchange', handleDurationChange);
      player.addEventListener('loadedmetadata', handleLoadedmetadata);
    }

    return () => {
      if (player.removeEventListener) {
        player.removeEventListener('play', handlePlay);
        player.removeEventListener('durationchange', handleDurationChange);
        player.removeEventListener('loadedmetadata', handleLoadedmetadata);
      }
    };
  }, [onDurationChange, onViewTracked]);

  return (
    <div className="w-full bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
      <mux-player
        ref={playerRef}
        playback-id={playbackId}
        poster={thumbnailUrl}
        metadata-video-title={title || 'Video'}
        stream-type="on-demand"
        preload="auto"
        controls={true}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
