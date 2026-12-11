import { useCallback, useState } from 'react';
import { X, Heart, Share2, Eye, Mic } from 'lucide-react';
import MuxPlayer from './MuxPlayer';
import { isEmbedContentUrl } from '../lib/masterclassVideo';

interface ContentItem {
  id: string;
  user_id: string;
  title: string;
  creator: string;
  description?: string;
  thumbnail_url: string;
  content_url: string;
  duration?: string;
  like_count: number;
  views_count?: number;
  type: string;
}

interface VideoPlaybackModalProps {
  isOpen: boolean;
  content: ContentItem | null;
  isLiked: boolean;
  onClose: () => void;
  onLikeToggle: (contentId: string) => void;
  onFollowToggle?: (creator: string) => void;
  isFollowing?: boolean;
}

export default function VideoPlaybackModal({
  isOpen,
  content,
  isLiked,
  onClose,
  onLikeToggle,
  onFollowToggle,
  isFollowing,
}: VideoPlaybackModalProps) {
  const [duration, setDuration] = useState<number | null>(null);
  const handleDurationChange = useCallback((seconds: number) => {
    setDuration((current) => current === seconds ? current : seconds);
  }, []);

  if (!isOpen || !content) return null;

  // Extract playback ID from Mux stream URL or use it directly
  const getPlaybackId = () => {
    if (!content.content_url) return '';
    
    // If it's a Mux stream URL (https://stream.mux.com/{playback-id}.m3u8)
    if (content.content_url.includes('stream.mux.com')) {
      const match = content.content_url.match(/stream\.mux\.com\/([a-zA-Z0-9]+)/);
      return match ? match[1] : '';
    }
    
    // If it's already a playback ID
    if (!content.content_url.includes('://')) {
      return content.content_url;
    }
    
    return '';
  };

  const playbackId = getPlaybackId();
  const podcastMediaKind = (() => {
    if (content.type !== 'podcast' || !content.content_url) return null;
    try {
      const pathname = new URL(content.content_url).pathname.toLowerCase();
      if (/\.(mp3|wav|ogg|m4a|aac|flac)$/.test(pathname)) return 'audio';
    } catch {
      return null;
    }
    return null;
  })();
  const isDirectVideo = (() => {
    if (!content.content_url) return false;
    try {
      return /\.(mp4|webm|mov|m4v|avi)$/.test(new URL(content.content_url).pathname.toLowerCase());
    } catch {
      return false;
    }
  })();

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${minutes}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 bg-black/95 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="rounded-2xl border border-white/15 bg-slate-950/95 w-full max-w-5xl max-h-[90vh]"
        style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <div className="sticky top-0 flex justify-between items-center p-4 border-b border-white/10 bg-gray-900 z-10">
          <h2 className="text-xl font-bold text-white">{content.title}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-400 hover:text-white" />
          </button>
        </div>

        {/* Scrollable Content Wrapper */}
        <div className="overflow-y-auto flex-1">
          {/* Video Player Section */}
          <div className="bg-black p-6 flex justify-center">
            <div className="w-full max-w-4xl">
              {isEmbedContentUrl(content.content_url) ? (
                <iframe
                  src={content.content_url}
                  title={content.title}
                  className="w-full rounded-lg"
                  style={{ aspectRatio: '16/9' }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : playbackId ? (
                <MuxPlayer
                  playbackId={playbackId}
                  thumbnailUrl={content.thumbnail_url}
                  title={content.title}
                  onDurationChange={handleDurationChange}
                  preload="auto"
                />
              ) : podcastMediaKind === 'audio' ? (
                <div className="flex min-h-64 flex-col items-center justify-center gap-5 rounded-lg bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 p-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-500/15 text-rose-300">
                    <Mic className="h-9 w-9" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">Now playing</h3>
                    <p className="mt-1 text-gray-300">{content.title}</p>
                  </div>
                  <audio
                    controls
                    autoPlay
                    src={content.content_url}
                    className="w-full max-w-xl"
                    onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
                  />
                </div>
              ) : isDirectVideo ? (
                <div className="flex min-h-64 items-center justify-center rounded-lg bg-gray-800 p-6 text-center">
                  <p className="text-gray-300">This video has not been processed by Mux yet. Re-upload it from Content to enable playback.</p>
                </div>
              ) : (
                <div className="w-full bg-gray-800 rounded-lg flex items-center justify-center" style={{ aspectRatio: '16/9' }}>
                  <p className="text-red-400">Unable to load this media.</p>
                </div>
              )}
            </div>
          </div>

          {/* Content Info */}
          <div className="p-6 space-y-6 border-t border-white/10">
            {/* Title and Duration */}
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">{content.title}</h1>
              <div className="flex flex-wrap items-center gap-4 text-gray-400 text-sm">
                {content.views_count !== undefined && (
                  <div className="flex items-center space-x-2">
                    <Eye className="w-4 h-4" />
                    <span>{content.views_count.toLocaleString()} views</span>
                  </div>
                )}
                {duration && (
                  <div className="flex items-center space-x-2">
                    <span>Duration: {formatDuration(duration)}</span>
                  </div>
                )}
                <div className="flex items-center space-x-2">
                  <Heart className="w-4 h-4" />
                  <span>{content.like_count.toLocaleString()} likes</span>
                </div>
              </div>
            </div>

            {/* Creator Info */}
            <div className="flex items-center justify-between py-4 border-y border-white/10">
              <div>
                <p className="text-white font-semibold mb-1">By {content.creator}</p>
                <p className="text-gray-400 text-sm">Content Creator</p>
              </div>
              <button
                onClick={() => onFollowToggle?.(content.creator)}
                className="px-6 py-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all font-medium"
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            </div>

            {/* Description */}
            {content.description && (
              <div>
                <h3 className="text-white font-semibold mb-3">About this content</h3>
                <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">{content.description}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4 border-t border-white/10">
              <button
                onClick={() => onLikeToggle(content.id)}
                className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-lg font-medium transition-all ${
                  isLiked
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'glass-effect text-gray-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Heart className="w-5 h-5" fill={isLiked ? 'currentColor' : 'none'} />
                <span>{isLiked ? 'Liked' : 'Like'}</span>
              </button>
              <button className="flex-1 flex items-center justify-center space-x-2 py-3 glass-effect text-gray-300 hover:text-white hover:bg-white/10 rounded-lg font-medium transition-all">
                <Share2 className="w-5 h-5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
