export const extractDuration = (source: File | string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const isRemoteUrl = typeof source === 'string';
    const isAudio = isRemoteUrl
      ? /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(new URL(source).pathname)
      : source.type.startsWith('audio/');
    const mediaElement = document.createElement(isAudio ? 'audio' : 'video');
    const mediaUrl = isRemoteUrl ? source : URL.createObjectURL(source);
    mediaElement.preload = 'metadata';
    mediaElement.crossOrigin = 'anonymous';

    const cleanup = () => {
      clearTimeout(timeout);
      mediaElement.removeEventListener('loadedmetadata', handleLoadedMetadata);
      mediaElement.removeEventListener('error', handleError);
      mediaElement.removeAttribute('src');
      mediaElement.load();
      if (!isRemoteUrl) URL.revokeObjectURL(mediaUrl);
    };

    const handleLoadedMetadata = () => {
      const duration = mediaElement.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        cleanup();
        reject(new Error('Failed to load media duration'));
        return;
      }

      const hours = Math.floor(duration / 3600);
      const minutes = Math.floor((duration % 3600) / 60);
      const seconds = Math.floor(duration % 60);
      const formattedDuration = hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
        : `${minutes}:${String(seconds).padStart(2, '0')}`;

      cleanup();
      resolve(formattedDuration);
    };

    const handleError = () => {
      cleanup();
      reject(new Error('Failed to load media duration'));
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Media duration detection timeout'));
    }, 10000);

    mediaElement.addEventListener('loadedmetadata', handleLoadedMetadata);
    mediaElement.addEventListener('error', handleError);
    mediaElement.src = mediaUrl;
  });
};
