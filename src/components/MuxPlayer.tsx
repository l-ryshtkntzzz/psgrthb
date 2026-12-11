import React, { useEffect, useRef } from 'react';

interface MuxPlayerProps {
  playbackId: string;
  thumbnailUrl?: string;
  title?: string;
  onDurationChange?: (duration: number) => void;
  onViewTracked?: () => void;
  preload?: 'none' | 'metadata' | 'auto';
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
  preload = 'metadata',
}: MuxPlayerProps) {
  const playerRef = useRef<HTMLElement>(null);
  const hasTrackedView = useRef(false);

  useEffect(() => {
    void import('@mux/mux-player');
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
        preload={preload}
        controls={true}
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
