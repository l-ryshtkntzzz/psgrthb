import { supabase } from './supabase';
import { extractDuration } from './getDuration';

export const updateDurationInDatabase = async (contentId: string, videoUrl: string): Promise<string | null> => {
  try {
    const duration = await extractDuration(videoUrl);
    if (duration === '0:00') return null;

    await supabase
      .from('media_page_content')
      .update({ duration })
      .eq('id', contentId);

    return duration;
  } catch (error) {
    console.error('Failed to auto-update duration:', error);
    return null;
  }
};
