import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Play,
  Clock,
  Users,
  Award,
  Star,
  BookOpen,
  Filter,
  Search,
  CheckCircle,
  Lock,
  Bookmark,
  LayoutGrid,
  List as ListIcon,
  Briefcase,
  Eye,
  X,
  UploadCloud,
  ImageIcon,
  Film,
  Music,
  Edit3,
  Trash2,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePreloadedData } from '../context/DataPreloadContext';
import { supabase } from '../lib/supabase';
import { uploadToB2 } from '../lib/b2Upload';
import { isUserAdmin } from '../lib/adminUtils';
import { useDragReorder } from '../hooks/useDragReorder';
import { extractDuration } from '../lib/getDuration';
import { useMediaPageEdit } from '../hooks/useMediaPageEdit';
import { useContentDeletion } from '../hooks/useContentDeletion';
import { useMediaPageLike, useMediaPageFollow } from '../hooks/useMediaPageInteraction';
import { useEnrollment } from '../hooks/useEnrollment';
import EditMasterclassContentModal from '../components/EditMasterclassContentModal';
import ContentCountdownTimer from '../components/ContentCountdownTimer';
import MasterclassVideoSource from '../components/MasterclassVideoSource';
import { toContentUrl, type ProcessedVideo } from '../lib/masterclassVideo';
import EnrollmentModal from '../components/EnrollmentModal';
import PersonalGrowthShowcase from '../components/PersonalGrowthShowcase';
import PersonalGrowthPrograms from '../components/PersonalGrowthPrograms';
import PersonalGrowthProgramEditorModal from '../components/PersonalGrowthProgramEditorModal';
import {
  isPersonalGrowthEnabled,
  isStandalonePersonalGrowthFormat,
  shouldShowPersonalGrowthCategory,
  type CourseCurriculum,
  type PersonalGrowthBlueprint,
} from '../lib/personalGrowthCourses';

type ViewMode = 'courses' | 'workshops' | 'learning' | 'teaching' | 'mentorship';
type LayoutMode = 'grid' | 'list';

type ContentItem = {
  id: string;
  title: string;
  creator: string;
  category: string;
  thumbnail_url: string;
  duration: string | null;
  views_count: number;
  like_count: number;
  is_premium: boolean;
  description: string;
  type: string;
  level?: string;
  learning_outcomes?: string[];
  features?: string[];
  lessons_count?: number;
  learning_format?: string;
  curriculum?: CourseCurriculum;
  content_url?: string | null;
  status?: string;
  deleted_at?: string | null;
  auto_delete_at?: string | null;
  saved?: boolean;
  course_price?: number;
  course_currency?: string;
  display_order?: number;
  created_at?: string;
};

export default function Masterclass() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const personalGrowthEnabled = isPersonalGrowthEnabled();
  const defaultCourseCategory = personalGrowthEnabled ? 'personal-growth' : 'professional-development';
  const [isAdmin] = useState(user?.email ? isUserAdmin(user.email) : false);
  const { draggedItem, handleDragStart, handleDragOver, handleDrop, handleDragEnd, saveOrderToDatabase } = useDragReorder();
  const preloadedData = usePreloadedData();

  const [viewMode, setViewMode] = useState<ViewMode>('courses');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('grid');
  const [programEditor, setProgramEditor] = useState<{ kind: 'workshop' | 'mentorship'; blueprint: PersonalGrowthBlueprint } | null>(null);
  const [programRefreshKey, setProgramRefreshKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState(personalGrowthEnabled ? 'personal-growth' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'all' | 'popular' | 'newest' | 'highest-rated'>('all');
  const [bookmarkedCourseIds, setBookmarkedCourseIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string>('');

  // Initialize with preloaded data for instant display (zero delay)
  const [courseContent, setCourseContent] = useState<ContentItem[]>(preloadedData.masterclassContent);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadBlueprintId, setUploadBlueprintId] = useState<string | null>(null);
  const [uploadBlueprintTitle, setUploadBlueprintTitle] = useState<string | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadCategory, setUploadCategory] = useState(defaultCourseCategory);
  const [uploadLearningFormat, setUploadLearningFormat] = useState('Self-paced course');
  const [uploadCurriculum, setUploadCurriculum] = useState<CourseCurriculum>({ version: 1, lessons: [], resources: [] });
  const [uploadPrerequisites, setUploadPrerequisites] = useState('');
  const [uploadTargetAudience, setUploadTargetAudience] = useState('');
  const [uploadCourseDuration, setUploadCourseDuration] = useState('');
  const [uploadResourceFiles, setUploadResourceFiles] = useState<File[]>([]);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadDragActive, setUploadDragActive] = useState(false);
  const [uploadLevel, setUploadLevel] = useState('All Levels');
  const [uploadLearningObjectives, setUploadLearningObjectives] = useState<string[]>([]);
  const [uploadLearningObjectiveInput, setUploadLearningObjectiveInput] = useState('');
  const [uploadFeatures, setUploadFeatures] = useState<string[]>([]);
  const [uploadFeatureInput, setUploadFeatureInput] = useState('');
  const [uploadLessons, setUploadLessons] = useState('');
  const uploadFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadThumbnail, setUploadThumbnail] = useState<File | null>(null);
  const [uploadThumbnailPreview, setUploadThumbnailPreview] = useState<string | null>(null);
  const uploadThumbnailInputRef = useRef<HTMLInputElement>(null);
  const [uploadIntroContentUrl, setUploadIntroContentUrl] = useState<string | null>(null);
  const [uploadIntroVideoUrl, setUploadIntroVideoUrl] = useState<string | undefined>(undefined);
  const [uploadVideoId, setUploadVideoId] = useState<string | null>(null);
  const [uploadVideoDuration, setUploadVideoDuration] = useState<string | null>(null);
  const [uploadPrice, setUploadPrice] = useState<number>(0);
  const [uploadThumbnailMode, setUploadThumbnailMode] = useState<'upload' | 'url'>('upload');
  const [uploadThumbnailUrl, setUploadThumbnailUrl] = useState('');
  const [uploadThumbnailDragActive, setUploadThumbnailDragActive] = useState(false);
  const [lessonVideos, setLessonVideos] = useState<Record<number, ProcessedVideo>>({});
  const [curriculumVersion, setCurriculumVersion] = useState(0);
  const [processingVideos, setProcessingVideos] = useState<Record<string, boolean>>({});
  const isAnyVideoProcessing = Object.values(processingVideos).some(Boolean);
  const setVideoProcessing = useCallback(
    (slot: string, isProcessing: boolean) => setProcessingVideos((prev) => ({ ...prev, [slot]: isProcessing })),
    []
  );
  const [uploadCurrency, setUploadCurrency] = useState('UGX');
  const [userCourses, setUserCourses] = useState<ContentItem[]>([]);
  const [loadingUserCourses, setLoadingUserCourses] = useState(true);
  const [showManageCoursesModal, setShowManageCoursesModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<ContentItem | null>(null);
  const [editError, setEditError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [savingContentId, setSavingContentId] = useState<string | null>(null);
  const [deletingContentId, setDeletingContentId] = useState<string | null>(null);
  const [playingCourse, setPlayingCourse] = useState<ContentItem | null>(null);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [userLikes, setUserLikes] = useState<Set<string>>(new Set());
  const [userFollows, setUserFollows] = useState<Set<string>>(new Set());
  const [enrolledCourses, setEnrolledCourses] = useState<any[]>([]);
  const [loadingEnrolledCourses, setLoadingEnrolledCourses] = useState(false);
  const [showEnrollmentModal, setShowEnrollmentModal] = useState(false);
  const [enrollmentCourse, setEnrollmentCourse] = useState<ContentItem | null>(null);

  const { editContent } = useMediaPageEdit();
  const { deleteFromDestination, saveContent, getDeletionInfo } = useContentDeletion();
  const { toggleLike } = useMediaPageLike();
  const { toggleFollow } = useMediaPageFollow();
  const { fetchEnrollments } = useEnrollment();

  const ALLOWED_TYPES = {
    image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    video: ['video/mp4', 'video/webm', 'video/quicktime'],
    audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
  };
  const ALLOWED_RESOURCE_TYPES = new Set([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
  ]);

  const courseCategories = useMemo(
    () => [
      'all',
      'digital-marketing',
      'brand-ambassador',
      'media-communications',
      'media-production',
      'art-&-design',
      'modelling',
      'dance-&-choreography',
      'acting',
      'critical-media-literacy',
      'film-video-production',
      'audio-production',
      'music',
      'event-management',
      'marketing-&-advertising',
      'AI-research-&-innovation',
      'business-development',
      'professional-development',
      'personal-development',
      ...(personalGrowthEnabled ? ['personal-growth'] : []),
    ],
    [personalGrowthEnabled]
  );

  function getCategoryLabel(category: string): string {
    if (category === 'marketing-&-advertising') return 'Branding, Marketing & Advertising';
    if (category === 'AI-research-&-innovation') return 'AI, Research & Innovation';
    if (category === 'media-communications') return 'Communications';
    if (category === 'brand-ambassador') return 'Brand Ambassador Skills';
    return category
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  function maskNumber(n: number): string {
    const digits = String(Math.max(1, Math.abs(Math.trunc(n)))).length;
    return '-'.repeat(digits);
  }

  function maskRating(r: number): string {
    const len = (Number.isFinite(r) ? r : 0).toFixed(1).length;
    return '-'.repeat(len);
  }

  const fetchCourseContent = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('get_content_by_destination', {
        destination: 'masterclass'
      });

      if (error) throw error;
      if (data) {
        const visibleCourses: ContentItem[] = data.filter((item: ContentItem) => shouldShowPersonalGrowthCategory(item.category));
        // Prefetch all thumbnail URLs to prevent image flicker when updating state
        const prefetchPromises = visibleCourses.map(
          (item) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.onload = () => resolve();
              img.onerror = () => resolve();
              img.src = item.thumbnail_url;
            })
        );
        await Promise.all(prefetchPromises);

        setCourseContent(visibleCourses);
        // Cache for instant load next time (localStorage for persistence)
        try {
          localStorage.setItem('masterclass_content_thumbnails', JSON.stringify(visibleCourses));
        } catch (e) {
          // localStorage might be full, ignore
        }
        sessionStorage.setItem('masterclass_content_cache', JSON.stringify(visibleCourses));
      }
    } catch (err) {
      console.error('Error fetching course content:', err);
    }
  }, []);

  const fetchUserCourses = useCallback(async () => {
    if (!user) return;
    try {
      setLoadingUserCourses(true);
      const { data, error } = await supabase
        .from('masterclass_page_content')
        .select('*')
        .eq('user_id', user.id)
        .neq('status', 'permanently_deleted')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setUserCourses(data.filter((item) =>
          shouldShowPersonalGrowthCategory(item.category)
          && !isStandalonePersonalGrowthFormat(item.category, item.learning_format)
        ));
      }
    } catch (err) {
      console.error('Error fetching user courses:', err);
    } finally {
      setLoadingUserCourses(false);
    }
  }, [user]);

  const fetchUserEnrolledCourses = useCallback(async () => {
    if (!user) return;
    try {
      setLoadingEnrolledCourses(true);

      // Fetch enrollments
      const enrollments = await fetchEnrollments(user.id);

      if (!enrollments || enrollments.length === 0) {
        setEnrolledCourses([]);
        return;
      }

      // Get course details for enrolled courses
      const courseIds = enrollments.map((e: any) => e.course_id);
      const { data: courses, error } = await supabase
        .from('masterclass_page_content')
        .select('*')
        .in('id', courseIds);

      if (error) throw error;

      // Merge enrollment data with course data
      const merged = courses?.filter((course) =>
        shouldShowPersonalGrowthCategory(course.category)
        && !isStandalonePersonalGrowthFormat(course.category, course.learning_format)
      ).map((course) => {
        const enrollment = enrollments.find((e: any) => e.course_id === course.id);
        return {
          ...course,
          enrollment
        };
      }) || [];

      setEnrolledCourses(merged);
    } catch (err) {
      console.error('Error fetching enrolled courses:', err);
    } finally {
      setLoadingEnrolledCourses(false);
    }
  }, [user, fetchEnrollments]);

  useEffect(() => {
    fetchCourseContent();
  }, [fetchCourseContent]);

  useEffect(() => {
    if (user && showManageCoursesModal) {
      fetchUserCourses();
    }
  }, [user, showManageCoursesModal, fetchUserCourses]);

  useEffect(() => {
    if (user && viewMode === 'learning') {
      fetchUserEnrolledCourses();
    }
  }, [user, viewMode, fetchUserEnrolledCourses]);

  useEffect(() => {
    if (user) fetchUserInteractions();
  }, [user]);

  useEffect(() => {
    if (user) {
      const unsubscribe = subscribeToRealTimeUpdates();
      return () => {
        if (unsubscribe) unsubscribe();
      };
    }
  }, [user]);

  const fetchUserInteractions = async () => {
    if (!user) return;

    try {
      const { data: likes } = await supabase
        .from('media_page_likes')
        .select('content_id')
        .eq('user_id', user.id);

      if (likes) {
        setUserLikes(new Set(likes.map((l: any) => l.content_id)));
      }

      const { data: follows } = await supabase
        .from('media_page_follows')
        .select('creator_name')
        .eq('follower_id', user.id);

      if (follows) {
        setUserFollows(new Set(follows.map((f: any) => f.creator_name)));
      }
    } catch (err) {
      console.error('Error fetching interactions:', err);
    }
  };

  const subscribeToRealTimeUpdates = () => {
    const contentChannel = supabase
      .channel('public:masterclass_page_content')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'masterclass_page_content',
        },
        (payload: any) => {
          setCourseContent((prev) =>
            prev.map((item) =>
              item.id === payload.new.id
                ? {
                    ...item,
                    like_count: payload.new.like_count,
                  }
                : item
            )
          );
        }
      )
      .subscribe();

    const likesChannel = supabase
      .channel('public:media_page_likes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'media_page_likes',
        },
        () => {
          if (user) {
            fetchUserInteractions();
          }
        }
      )
      .subscribe();

    return () => {
      contentChannel.unsubscribe();
      likesChannel.unsubscribe();
    };
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem('bookmarkedCourseIds');
      if (stored) {
        const parsed = JSON.parse(stored) as string[];
        if (Array.isArray(parsed)) setBookmarkedCourseIds(parsed);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('bookmarkedCourseIds', JSON.stringify(bookmarkedCourseIds));
    } catch {}
  }, [bookmarkedCourseIds]);

  const getMediaType = (file: File): string => {
    if (Object.values(ALLOWED_TYPES.image).includes(file.type)) return 'image';
    if (Object.values(ALLOWED_TYPES.video).includes(file.type)) return 'video';
    if (Object.values(ALLOWED_TYPES.audio).includes(file.type)) return 'audio';
    return 'unknown';
  };

  const isValidFile = (file: File): boolean => {
    const allAllowed = Object.values(ALLOWED_TYPES).flat();
    return allAllowed.includes(file.type);
  };

  const getFileIcon = (file: File) => {
    const type = getMediaType(file);
    switch (type) {
      case 'image':
        return <ImageIcon className="w-12 h-12 text-blue-400" />;
      case 'video':
        return <Film className="w-12 h-12 text-purple-400" />;
      case 'audio':
        return <Music className="w-12 h-12 text-green-400" />;
      default:
        return <UploadCloud className="w-12 h-12 text-gray-400" />;
    }
  };

  const handleUploadFileSelect = (selectedFile: File | null) => {
    if (!selectedFile) return;

    if (!isValidFile(selectedFile)) {
      setUploadError('File type not supported. Please upload an image, video, or audio file.');
      return;
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      setUploadError('File must be smaller than 100MB');
      return;
    }

    setUploadFile(selectedFile);
    setUploadError(null);

    const type = getMediaType(selectedFile);

    if (type === 'image') {
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadPreview(e.target?.result as string);
      };
      reader.readAsDataURL(selectedFile);
    } else {
      setUploadPreview(null);
    }
  };

  const handleUploadThumbnailSelect = (selectedFile: File | null) => {
    if (!selectedFile) return;

    if (!Object.values(ALLOWED_TYPES.image).includes(selectedFile.type)) {
      setUploadError('Thumbnail must be an image file (JPEG, PNG, GIF, or WebP)');
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setUploadError('Thumbnail must be smaller than 10MB');
      return;
    }

    setUploadThumbnail(selectedFile);
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadThumbnailPreview(e.target?.result as string);
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleUploadInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) handleUploadFileSelect(selectedFile);
  };

  const handleUploadThumbnailInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) handleUploadThumbnailSelect(selectedFile);
  };

  const handleUploadDrag = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setUploadDragActive(true);
    } else if (e.type === 'dragleave') {
      setUploadDragActive(false);
    }
  };

  const handleUploadDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadDragActive(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) handleUploadFileSelect(droppedFile);
  };

  const handleUploadThumbnailDrag = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setUploadThumbnailDragActive(true);
    } else if (e.type === 'dragleave') {
      setUploadThumbnailDragActive(false);
    }
  };

  const handleUploadThumbnailDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadThumbnailDragActive(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) handleUploadThumbnailSelect(droppedFile);
  };

  const applyGrowthBlueprint = (blueprint: PersonalGrowthBlueprint) => {
    if (!personalGrowthEnabled) return;
    if (!user) {
      navigate('/signin');
      return;
    }

    setUploadBlueprintId(blueprint.id);
    setUploadBlueprintTitle(blueprint.title);
    setUploadTitle(blueprint.title);
    setUploadDescription(blueprint.description);
    setUploadCategory('personal-growth');
    setUploadLearningFormat(blueprint.learning_format);
    setUploadCurriculum(blueprint.curriculum);
    setLessonVideos({});
    setCurriculumVersion((version) => version + 1);
    setUploadPrerequisites(blueprint.prerequisites);
    setUploadTargetAudience(blueprint.target_audience);
    setUploadCourseDuration(blueprint.duration);
    setUploadLevel(blueprint.level);
    setUploadLearningObjectives(blueprint.learning_outcomes);
    setUploadFeatures(blueprint.features);
    setUploadLessons(String(blueprint.curriculum.lessons.length));
    setUploadThumbnailMode('url');
    setUploadThumbnailUrl(blueprint.thumbnail_url);
    setUploadIntroVideoUrl(blueprint.intro_video_url);
    setUploadIntroContentUrl(null);
    setUploadVideoId(null);
    setUploadVideoDuration(null);
    setUploadResourceFiles([]);
    setUploadPrice(0);
    setUploadCurrency('UGX');
    setUploadError(null);
    setShowUploadModal(true);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!shouldShowPersonalGrowthCategory(uploadCategory)) {
      setUploadError('Personal Growth content is not available on this platform');
      return;
    }

    if (!user || !profile) {
      setUploadError('You must be logged in to upload content');
      return;
    }

    if (!uploadTitle) {
      setUploadError('Title is required');
      return;
    }

    if (isAnyVideoProcessing) {
      setUploadError('Wait for the lesson videos to finish processing before saving');
      return;
    }

    // Validate thumbnail (either uploaded or URL)
    let finalThumbnailUrl = '';
    if (uploadThumbnailMode === 'upload') {
      if (!uploadThumbnail) {
        setUploadError('Please select a thumbnail image');
        return;
      }
    } else {
      if (!uploadThumbnailUrl.trim()) {
        setUploadError('Please enter a thumbnail URL');
        return;
      }
      try {
        new URL(uploadThumbnailUrl);
        finalThumbnailUrl = uploadThumbnailUrl;
      } catch {
        setUploadError('Please enter a valid thumbnail URL');
        return;
      }
    }

    setUploadLoading(true);
    setUploadError(null);

    try {
      // Handle thumbnail URL or upload
      if (uploadThumbnailMode === 'upload' && uploadThumbnail) {
        const { publicUrl: thumbnailUrl, error: uploadThumbnailError } = await uploadToB2(
          uploadThumbnail,
          `masterclass_page_content/${user.id}`
        );

        if (uploadThumbnailError) throw uploadThumbnailError;
        finalThumbnailUrl = thumbnailUrl;
      }

      const uploadedResources = await Promise.all(uploadResourceFiles.map(async (file, index) => {
        const { publicUrl, error } = await uploadToB2(file, `masterclass_resources/${user.id}/${index}`);
        if (error) throw new Error(error);
        return { title: file.name, url: publicUrl, type: 'document' as const };
      }));
      const finalCurriculum: CourseCurriculum = {
        ...uploadCurriculum,
        ...(uploadBlueprintId ? { blueprint_id: uploadBlueprintId } : {}),
        lessons: uploadCurriculum.lessons.map((lesson, index) => {
          const video = lessonVideos[index];
          return video
            ? { ...lesson, content_url: toContentUrl(video), video_upload_id: video.kind === 'mux' ? video.videoUploadId : undefined }
            : lesson;
        }),
        resources: [...uploadCurriculum.resources, ...uploadedResources],
      };

      const contentPayload = {
        user_id: user.id,
        title: uploadTitle,
        creator: profile.name,
        description: uploadDescription || null,
        thumbnail_url: finalThumbnailUrl,
        content_url: uploadIntroContentUrl,
        type: 'course-material',
        category: uploadCategory || null,
        duration: uploadVideoDuration || uploadCourseDuration || null,
        level: uploadLevel,
        learning_outcomes: uploadLearningObjectives,
        features: uploadFeatures,
        lessons_count: uploadCurriculum.lessons.length || parseInt(uploadLessons) || 0,
        learning_format: uploadLearningFormat,
        curriculum: finalCurriculum,
        prerequisites: uploadPrerequisites || null,
        target_audience: uploadTargetAudience || null,
        video_upload_id: uploadVideoId,
        course_price: uploadPrice || 0,
        course_currency: uploadCurrency,
        is_premium: false,
        status: 'published',
      };

      if (uploadBlueprintId) {
        const { data: taggedCourses, error: taggedError } = await supabase
          .from('masterclass_page_content')
          .select('id')
          .eq('user_id', user.id)
          .eq('category', 'personal-growth')
          .eq('status', 'published')
          .eq('curriculum->>blueprint_id', uploadBlueprintId);

        if (taggedError) throw taggedError;

        let matchingCourses = taggedCourses || [];
        if (!matchingCourses.length && uploadBlueprintTitle) {
          const { data: legacyCourses, error: legacyError } = await supabase
            .from('masterclass_page_content')
            .select('id')
            .eq('user_id', user.id)
            .eq('title', uploadBlueprintTitle)
            .eq('category', 'personal-growth')
            .eq('status', 'published');

          if (legacyError) throw legacyError;
          matchingCourses = legacyCourses || [];
        }

        if (matchingCourses.length) {
          const { error: updateError } = await supabase
            .from('masterclass_page_content')
            .update(contentPayload)
            .eq('user_id', user.id)
            .in('id', matchingCourses.map((course) => course.id));

          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase.from('masterclass_page_content').insert([
            { ...contentPayload, views_count: 0, like_count: 0 },
          ]);

          if (insertError) throw insertError;
        }
      } else {
        const { error: insertError } = await supabase.from('masterclass_page_content').insert([
          { ...contentPayload, views_count: 0, like_count: 0 },
        ]);

        if (insertError) throw insertError;
      }

      setUploadSuccess(true);
      setUploadBlueprintId(null);
      setUploadBlueprintTitle(null);
      setUploadTitle('');
      setUploadDescription('');
      setUploadIntroContentUrl(null);
      setUploadVideoId(null);
      setUploadVideoDuration(null);
      setUploadIntroVideoUrl(undefined);
      setUploadPreview(null);
      setUploadThumbnail(null);
      setUploadThumbnailPreview(null);
      setUploadResourceFiles([]);
      setUploadCategory(defaultCourseCategory);
      setUploadLearningFormat('Self-paced course');
      setUploadCurriculum({ version: 1, lessons: [], resources: [] });
      setUploadPrerequisites('');
      setUploadTargetAudience('');
      setUploadCourseDuration('');
      setUploadLevel('All Levels');
      setUploadLearningObjectives([]);
      setUploadLearningObjectiveInput('');
      setUploadFeatures([]);
      setUploadFeatureInput('');
      setUploadLessons('');
      setUploadPrice(0);
      setUploadThumbnailMode('upload');
      setUploadThumbnailUrl('');
      setUploadThumbnailDragActive(false);
      setLessonVideos({});
      setUploadCurrency('UGX');

      // Refresh course content
      fetchCourseContent();

      setTimeout(() => {
        setUploadSuccess(false);
        setShowUploadModal(false);
      }, 2000);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload content');
    } finally {
      setUploadLoading(false);
    }
  };

  const filteredCourses = useMemo(() => {
    const categoryValue = activeCategory;
    return courseContent.filter((course) => {
      const matchesPlatform = shouldShowPersonalGrowthCategory(course.category);
      const matchesCategory = categoryValue === 'all' || course.category === categoryValue;
      const loweredQuery = searchQuery.toLowerCase();
      const matchesSearch =
        loweredQuery.length === 0 ||
        course.title.toLowerCase().includes(loweredQuery) ||
        course.creator.toLowerCase().includes(loweredQuery) ||
        course.description.toLowerCase().includes(loweredQuery);
      return matchesPlatform && matchesCategory && matchesSearch;
    });
  }, [courseContent, activeCategory, searchQuery]);

  const sortedCourses = useMemo(() => {
    const items = [...filteredCourses];

    switch (sortBy) {
      case 'all':
        return items.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
      case 'newest':
        return items.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
      case 'popular':
        return items.sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
      case 'highest-rated':
        return items.sort((a, b) => (b.like_count || 0) - (a.like_count || 0));
      default:
        return items.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
    }
  }, [filteredCourses, sortBy]);

  const handleEnroll = (courseId: string) => {
    if (!user) {
      alert('Please sign up or sign in to enroll.');
      navigate('/signin');
      return;
    }
    if (user.tier === 'free') {
      alert('Upgrade to Premium to access masterclasses!');
      return;
    }
    alert(`Enrollment successful! Welcome to the masterclass.`);
  };

  const handleBookmarkToggle = (courseId: string) => {
    setBookmarkedCourseIds((prev) => {
      const exists = prev.includes(courseId);
      const next = exists ? prev.filter((id) => id !== courseId) : [...prev, courseId];
      setToastMessage(exists ? 'Removed Bookmark' : 'Added Bookmark');
      setTimeout(() => setToastMessage(''), 1600);
      return next;
    });
  };

  const handlePlayClick = (course: ContentItem) => {
    navigate(`/course/${course.id}?autoplay=true`);
  };

  const handleDropCourse = useCallback(
    async (dropIndex: number) => {
      if (!draggedItem) return;

      const dragIndex = draggedItem.index;
      if (dragIndex === dropIndex) return;

      // Work with FULL courseContent array for reordering
      const allItems = [...courseContent];
      const draggedItemData = allItems[dragIndex];

      if (!draggedItemData) return;

      // Remove from original position
      const [movedItem] = allItems.splice(dragIndex, 1);

      // Insert at new position
      allItems.splice(dropIndex, 0, movedItem);

      // Update display_order for ALL items - starting from 1, not 0
      const updatedItems = allItems.map((item, index) => ({
        ...item,
        display_order: index + 1,
      }));

      const result = await saveOrderToDatabase('masterclass_page_content', updatedItems);

      if (result.success) {
        setCourseContent(updatedItems);
        // Clear cache so fresh data is fetched on page reload
        sessionStorage.removeItem('masterclass_content_cache');
      } else {
        alert('Failed to save new course order. Please try again.');
      }
    },
    [draggedItem, courseContent, saveOrderToDatabase]
  );

  const handleToggleLike = async (courseId: string) => {
    if (!user) {
      navigate('/signin');
      return;
    }

    const isCurrentlyLiked = userLikes.has(courseId);
    const previousLikes = userLikes;
    const previousCourses = courseContent;

    setUserLikes((prev) => {
      const next = new Set(prev);
      if (isCurrentlyLiked) {
        next.delete(courseId);
      } else {
        next.add(courseId);
      }
      return next;
    });

    setCourseContent((prev) =>
      prev.map((item) =>
        item.id === courseId
          ? { ...item, like_count: isCurrentlyLiked ? item.like_count - 1 : item.like_count + 1 }
          : item
      )
    );

    const result = await toggleLike(courseId, isCurrentlyLiked, user.id);

    if (!result.success) {
      setUserLikes(previousLikes);
      setCourseContent(previousCourses);
    }
  };

  const handleToggleFollow = async (creatorName: string) => {
    if (!user) {
      navigate('/signin');
      return;
    }

    const isCurrentlyFollowing = userFollows.has(creatorName);
    const previousFollows = userFollows;

    setUserFollows((prev) => {
      const next = new Set(prev);
      if (isCurrentlyFollowing) {
        next.delete(creatorName);
      } else {
        next.add(creatorName);
      }
      return next;
    });

    const result = await toggleFollow(creatorName, isCurrentlyFollowing, user.id);

    if (!result.success) {
      setUserFollows(previousFollows);
    }
  };

  const searchPlaceholderMap: Record<ViewMode, string> = {
    courses: 'Search courses and instructors...',
    workshops: 'Search workshops and facilitators...',
    learning: 'Search your enrolled courses...',
    teaching: 'Search teaching resources...',
    mentorship: 'Search mentorship resources...'
  };

  const viewOptions: { key: ViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'courses', label: 'Courses', icon: BookOpen },
    ...(personalGrowthEnabled ? [{ key: 'workshops' as const, label: 'Workshops', icon: Clock }] : []),
    { key: 'learning', label: 'Learning', icon: Award },
    { key: 'teaching', label: 'Teaching', icon: Briefcase },
    ...(personalGrowthEnabled ? [{ key: 'mentorship' as const, label: 'Mentorship', icon: Users }] : [])
  ];

  const courseContainerClass =
    layoutMode === 'grid'
      ? 'grid gap-6 md:grid-cols-2 xl:grid-cols-3'
      : 'grid gap-4 md:block md:space-y-4';

  const getIcon = (type: string) => {
    switch (type) {
      case 'music-video':
      case 'movie':
      case 'image':
        return <Play className="w-12 h-12 text-white" />;
      case 'audio-music':
        return <Clock className="w-12 h-12 text-white" />;
      case 'blog':
        return <BookOpen className="w-12 h-12 text-white" />;
      case 'document':
        return <Search className="w-12 h-12 text-white" />;
      default:
        return <Play className="w-12 h-12 text-white" />;
    }
  };

  const handleEditCourseOpen = (course: ContentItem) => {
    setEditingCourse(course);
    setEditError(undefined);
  };

  const handleEditCourseClose = () => {
    setEditingCourse(null);
    setEditError(undefined);
  };

  const handleEditCourseSave = async (payload: {
    title: string;
    description?: string;
    category?: string;
    level?: string;
    learning_outcomes?: string[];
    features?: string[];
    lessons_count?: number;
    is_premium?: boolean;
    thumbnail_url?: string;
    content_url?: string;
    course_price?: number;
    course_currency?: string;
    duration?: string;
  }) => {
    if (!editingCourse) return;

    setIsSaving(true);
    setEditError(undefined);

    const result = await editContent(editingCourse.id, payload, 'masterclass');

    if (result.success) {
      setUserCourses((prev) =>
        prev.map((item) =>
          item.id === editingCourse.id
            ? {
                ...item,
                title: payload.title,
                description: payload.description || '',
                category: payload.category || '',
                level: payload.level || 'All Levels',
                learning_outcomes: payload.learning_outcomes || [],
                features: payload.features || [],
                lessons_count: payload.lessons_count || 0,
                is_premium: payload.is_premium ?? false,
                thumbnail_url: payload.thumbnail_url || item.thumbnail_url,
                content_url: payload.content_url || item.content_url,
                duration: payload.duration !== undefined ? payload.duration : item.duration,
                course_price: payload.course_price !== undefined ? payload.course_price : (item as any).course_price,
                course_currency: payload.course_currency !== undefined ? payload.course_currency : (item as any).course_currency,
              }
            : item
        )
      );
      // Refresh course content to reflect changes in courses tab
      fetchCourseContent();
      handleEditCourseClose();
    } else {
      setEditError(result.error || 'Failed to save changes');
    }

    setIsSaving(false);
  };

  const handleDeleteCourse = async (courseId: string) => {
    setDeletingContentId(courseId);
    setIsDeleting(true);
    setEditError(undefined);

    const result = await deleteFromDestination(courseId, 'masterclass', 'masterclass');

    if (result.success) {
      setUserCourses((prev) =>
        prev.map((item) =>
          item.id === courseId
            ? { ...item, status: 'pending_deletion', is_deleted_pending: true }
            : item
        )
      );
      // Refresh course content to reflect changes in courses tab
      fetchCourseContent();
    } else {
      setEditError(result.error || 'Failed to delete course');
    }

    setIsDeleting(false);
    setDeletingContentId(null);
  };

  const handleSaveCourse = async (courseId: string) => {
    setSavingContentId(courseId);
    const result = await saveContent(courseId, 'masterclass');
    if (result.success) {
      setUserCourses((prev) =>
        prev.map((item) =>
          item.id === courseId
            ? {
                ...item,
                saved: true,
                status: 'draft',
                deleted_at: null,
                auto_delete_at: null,
                is_deleted_pending: false,
              }
            : item
        )
      );
      // Refresh course content
      fetchCourseContent();
    }
    setSavingContentId(null);
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-playfair font-bold text-white mb-2">Masterclass</h1>
            <p className="text-gray-300">
              {personalGrowthEnabled
                ? 'Practical learning for self-awareness, resilience, habits, decision-making, and stronger relationships.'
                : 'Explore courses and learning resources for professional development.'}
            </p>
          </div>

          <Link
            to="/help-center"
            className="hidden md:inline-flex px-6 py-3 bg-gradient-to-r from-rose-500 to-purple-600 text-white font-semibold rounded-xl hover:shadow-xl transition-all items-center justify-center"
          >
            Help Center
          </Link>
        </div>

        <div className="flex space-x-1 glass-effect p-2 rounded-xl overflow-x-auto whitespace-nowrap w-full mb-8">
          {viewOptions.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => {
                setViewMode(key);
                setSearchQuery('');
                if (key === 'teaching' || key === 'mentorship') {
                  setActiveCategory('all');
                }
              }}
              className={`flex-shrink-0 flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-all duration-300 ${
                viewMode === key
                  ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-lg'
                  : 'text-gray-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="relative md:flex-[0.65]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder={searchPlaceholderMap[viewMode]}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 glass-effect rounded-xl border border-white/20 text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
            />
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6 md:flex-[0.35]">
            <div className="flex items-center gap-2 md:gap-4 w-full md:w-auto">
              <Filter className="text-gray-400 w-5 h-5 flex-shrink-0" />
              <select
                value={activeCategory}
                onChange={(e) => setActiveCategory(e.target.value)}
                disabled={viewMode === 'teaching' || viewMode === 'mentorship'}
                className="px-4 py-3 glass-effect rounded-xl border border-white/20 text-white bg-transparent focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all disabled:opacity-60 disabled:cursor-not-allowed ml-10 w-[calc(100%-2.5rem)] md:ml-0 md:w-auto md:min-w-[12rem]"
              >
                {courseCategories.map((category) => (
                  <option key={category} value={category} className="bg-gray-800 text-white">
                    {getCategoryLabel(category)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <span className="text-gray-400 flex-shrink-0">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full px-4 py-3 glass-effect rounded-xl border border-white/20 text-white bg-transparent focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all md:w-auto md:min-w-[8rem]"
              >
                <option value="all" className="bg-gray-800">All</option>
                <option value="newest" className="bg-gray-800">Newest</option>
                <option value="popular" className="bg-gray-800">Popular</option>
                <option value="highest-rated" className="bg-gray-800">Highest Rated</option>
              </select>
            </div>

            <div className="glass-effect px-3 py-2 rounded-xl hidden md:flex items-center gap-2 flex-shrink-0 md:ml-auto">
              <button
                onClick={() => setLayoutMode('grid')}
                className={`p-2 rounded-lg transition-colors ${
                  layoutMode === 'grid'
                    ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-lg'
                    : 'text-gray-300 hover:text-white hover:bg-white/10'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="w-5 h-5" />
              </button>
              <button
                onClick={() => setLayoutMode('list')}
                className={`p-2 rounded-lg transition-colors ${
                  layoutMode === 'list'
                    ? 'bg-gradient-to-r from-rose-500 to-purple-600 text-white shadow-lg'
                    : 'text-gray-300 hover:text-white hover:bg-white/10'
                }`}
                aria-label="List view"
              >
                <ListIcon className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'courses' && (
          <>
            {personalGrowthEnabled && <PersonalGrowthShowcase onPrepare={applyGrowthBlueprint} />}
            <div className={courseContainerClass}>
            {sortedCourses.length > 0 ? (
              sortedCourses.map((course) => {
                const isBookmarked = bookmarkedCourseIds.includes(course.id);
                // Get the actual index in the full courseContent array
                const fullArrayIndex = courseContent.findIndex(c => c.id === course.id);
                return (
                  <div
                    key={course.id}
                    draggable={isAdmin}
                    onDragStart={(e) => {
                      if (isAdmin) {
                        handleDragStart(e, course.id, fullArrayIndex);
                      }
                    }}
                    onDragOver={(e) => {
                      if (isAdmin) {
                        handleDragOver(e);
                      }
                    }}
                    onDrop={(e) => {
                      if (isAdmin) {
                        handleDropCourse(fullArrayIndex);
                      }
                    }}
                    onDragEnd={handleDragEnd}
                    className={`glass-effect rounded-2xl overflow-hidden hover-lift transition-all ${
                      isAdmin ? 'cursor-move' : ''
                    } ${
                      draggedItem?.id === course.id && isAdmin
                        ? 'opacity-50 ring-2 ring-blue-400'
                        : ''
                    } ${
                      layoutMode === 'list' ? 'md:flex' : ''
                    }`}
                  >
                    <div className={`${layoutMode === 'list' ? 'md:w-1/3 md:min-w-[240px]' : ''}`}>
                      <div className={`relative group ${layoutMode === 'list' ? 'md:h-full' : 'aspect-video'} bg-gray-800`}>
                        <img src={course.thumbnail_url} alt={course.title} className="w-full h-full object-cover" loading="lazy" />
                        <button
                          onClick={() => handleBookmarkToggle(course.id)}
                          className={`absolute top-3 right-3 p-2 rounded-full bg-black/40 transition-colors z-20 ${
                            isBookmarked ? 'text-purple-400' : 'text-gray-200 hover:text-white'
                          }`}
                          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark course'}
                        >
                          <Bookmark className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handlePlayClick(course)}
                          className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10 cursor-pointer hover:bg-black/60"
                          aria-label="Play course"
                        >
                          {getIcon(course.type)}
                        </button>
                        {course.is_premium && (
                          <div className="absolute top-2 left-2 px-2 py-1 bg-gradient-to-r from-yellow-400 to-orange-500 text-black text-xs font-bold rounded-full">
                            PREMIUM
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`${layoutMode === 'list' ? 'md:w-2/3' : ''} p-6`}>
                      <div className="flex items-center justify-between mb-2 gap-2">
                        {course.level && (
                          <span className="px-2 py-1 bg-rose-400/20 text-rose-300 text-xs rounded-full font-medium">
                            {course.level}
                          </span>
                        )}
                        <div className="flex items-center space-x-1 text-sm text-gray-200">
                          <Star className="w-4 h-4 text-yellow-400 fill-current" />
                          <span>0.0</span>
                        </div>
                      </div>
                      <h3 className="text-xl font-semibold text-white mb-2">{course.title}</h3>
                      <p className="text-gray-200 text-sm mb-3">by {course.creator}</p>
                      <p className="text-gray-300 text-sm mb-6 line-clamp-2">{course.description}</p>

                      <div className={`text-sm text-gray-200 mb-6 ${layoutMode === 'list' ? 'flex flex-wrap gap-x-6 gap-y-2' : 'flex items-center justify-between'}`}>
                        <div className="flex items-center space-x-1">
                          <Clock className="w-4 h-4" />
                          <span>{course.duration || 'Duration TBA'}</span>
                        </div>
                        {course.lessons_count && course.lessons_count > 0 && (
                          <div className="flex items-center space-x-1">
                            <BookOpen className="w-4 h-4" />
                            <span>{course.lessons_count} lessons</span>
                          </div>
                        )}
                      </div>

                      {course.features && course.features.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-6">
                          {course.features.map((feature, index) => (
                            <span key={index} className="px-2 py-1 bg-purple-400/20 text-purple-300 text-xs rounded font-medium">
                              {feature}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3">
                        <button
                          onClick={() => navigate(`/career-guidance/${course.id}`)}
                          className="flex-1 whitespace-nowrap px-4 py-2 bg-blue-500/20 text-blue-300 rounded-lg hover:bg-blue-500/30 transition-all font-medium text-sm border border-blue-500/30"
                        >
                          Career Guidance
                        </button>
                        <button
                          onClick={() => {
                            setEnrollmentCourse(course);
                            setShowEnrollmentModal(true);
                          }}
                          className="flex-1 px-4 py-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all font-medium text-sm"
                        >
                          Enroll
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : preloadedData.isLoaded ? (
              <div className="glass-effect rounded-2xl p-8 text-center text-gray-300 md:col-span-2 lg:col-span-3">
                No courses found. Try adjusting your search or filters.
              </div>
            ) : null}
            </div>
          </>
        )}

        {personalGrowthEnabled && viewMode === 'workshops' && (
          <PersonalGrowthPrograms
            kind="workshops"
            category={activeCategory}
            searchQuery={searchQuery}
            refreshKey={programRefreshKey}
            onPrepare={(blueprint) => {
              if (!user) {
                navigate('/signin');
                return;
              }
              setProgramEditor({ kind: 'workshop', blueprint });
            }}
          />
        )}

        {viewMode === 'learning' && (
          <div className="space-y-6">
            {!user ? (
              <div className="glass-effect p-8 rounded-2xl text-center">
                <Lock className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-300 mb-4">Sign in to view your enrolled courses</p>
                <button
                  onClick={() => navigate('/signin')}
                  className="px-6 py-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all"
                >
                  Sign In
                </button>
              </div>
            ) : loadingEnrolledCourses ? (
              <div className="glass-effect p-8 rounded-2xl text-center">
                <p className="text-gray-300">Loading your courses...</p>
              </div>
            ) : enrolledCourses.length > 0 ? (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold text-white mb-4">My Enrolled Courses</h2>
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {enrolledCourses.map((course) => (
                      <div
                        key={course.id}
                        className="glass-effect rounded-2xl overflow-hidden hover-lift transition-all cursor-pointer group"
                        onClick={() => navigate(`/course/${course.id}`)}
                      >
                        <div className="aspect-video bg-gray-800 relative overflow-hidden">
                          <img
                            src={course.thumbnail_url}
                            alt={course.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Play className="w-12 h-12 text-white" />
                          </div>
                        </div>
                        <div className="p-4">
                          <h3 className="text-lg font-semibold text-white mb-1">{course.title}</h3>
                          <p className="text-gray-400 text-sm mb-3">by {course.creator}</p>

                          {course.enrollment && (
                            <div className="space-y-3 mb-4">
                              <div>
                                <div className="flex justify-between items-center mb-2">
                                  <span className="text-xs text-gray-400">Progress</span>
                                  <span className="text-xs text-white font-semibold">
                                    {course.enrollment.progress_percentage || 0}%
                                  </span>
                                </div>
                                <div className="w-full bg-gray-700 rounded-full h-1.5">
                                  <div
                                    className="bg-gradient-to-r from-rose-500 to-purple-600 h-1.5 rounded-full transition-all"
                                    style={{ width: `${course.enrollment.progress_percentage || 0}%` }}
                                  ></div>
                                </div>
                              </div>
                              <p className="text-xs text-gray-400">
                                {course.enrollment.lessons_completed} of {course.lessons_count} lessons
                              </p>
                            </div>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/course/${course.id}`);
                            }}
                            className="w-full px-4 py-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all text-sm font-medium flex items-center justify-center gap-2"
                          >
                            Continue Learning
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-effect p-6 rounded-2xl">
                  <h2 className="text-2xl font-semibold text-white mb-4">My Achievements</h2>
                  <div className="space-y-3">
                    <div className="flex items-center space-x-3">
                      <CheckCircle className="w-8 h-8 text-green-400" />
                      <div>
                        <div className="text-white font-medium">Courses Enrolled</div>
                        <div className="text-gray-400 text-sm">{enrolledCourses.length} courses</div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <Award className="w-8 h-8 text-yellow-400" />
                      <div>
                        <div className="text-white font-medium">Certificates</div>
                        <div className="text-gray-400 text-sm">
                          {enrolledCourses.filter((c) => c.enrollment?.status === 'completed').length} completed
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="glass-effect p-8 rounded-2xl text-center">
                <Lock className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-300 mb-4">You haven't enrolled in any courses yet</p>
                <button
                  onClick={() => setViewMode('courses')}
                  className="px-6 py-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all"
                >
                  Browse Courses
                </button>
              </div>
            )}
          </div>
        )}

        {viewMode === 'teaching' && (
          <div className="space-y-8">
            <div className="glass-effect p-8 rounded-2xl text-center">
              <BookOpen className="w-16 h-16 text-rose-400 mx-auto mb-4" />
              <h2 className="text-3xl font-playfair font-bold text-white mb-4">Become an Instructor</h2>
              <p className="text-gray-300 mb-6 max-w-2xl mx-auto">
                Use your expertise, professional accreditations or Masterclass certificate to apply and become an expert instructor, shaping the future of talent
              </p>
              <div className="grid md:grid-cols-3 gap-6 mb-8">
                <div className="p-4">
                  <Users className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                  <h3 className="text-white font-semibold mb-1">Access our audience</h3>
                  <p className="text-gray-400 text-sm">Connect with learners globally</p>
                </div>
                <div className="p-4">
                  <BookOpen className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                  <h3 className="text-white font-semibold mb-1">Submit and Track lessons</h3>
                  <p className="text-gray-400 text-sm">Leverage Analytics for accurate reporting</p>
                </div>
                <div className="p-4">
                  <Award className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                  <h3 className="text-white font-semibold mb-1">Manage your Teaching</h3>
                  <p className="text-gray-400 text-sm">Grow and improve with Platform support</p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (!user) {
                    alert('Please sign up or sign in to apply as an instructor.');
                    navigate('/signin');
                    return;
                  }
                  alert('Instructor application coming soon!');
                }}
                className="px-8 py-3 bg-gradient-to-r from-rose-500 to-purple-600 text-white font-semibold rounded-xl hover:shadow-xl transition-all"
              >
                Apply to Teach
              </button>
              <p className="text-gray-300 mt-6 max-w-2xl mx-auto">
                Track learner progress, assessment scores, and feedback to continually improve your profession.
              </p>
            </div>

            {user && (
              <div className="glass-effect p-6 rounded-2xl">
                <h2 className="text-2xl font-semibold text-white mb-6">Instructor Dashboard</h2>
                <div className="grid md:grid-cols-2 gap-6">
                  <button
                    onClick={() => setShowManageCoursesModal(true)}
                    className="p-6 bg-white/5 rounded-xl hover:bg-white/10 transition-colors text-left"
                  >
                    <BookOpen className="w-8 h-8 text-rose-400 mb-2" />
                    <h3 className="text-white font-semibold mb-1">Manage Courses</h3>
                    <p className="text-gray-400 text-sm">Create and edit your courses</p>
                  </button>
                  <button className="p-6 bg-white/5 rounded-xl hover:bg-white/10 transition-colors text-left">
                    <Users className="w-8 h-8 text-rose-400 mb-2" />
                    <h3 className="text-white font-semibold mb-1">View Students</h3>
                    <p className="text-gray-400 text-sm">Track student progress</p>
                  </button>
                  <button className="p-6 bg-white/5 rounded-xl hover:bg-white/10 transition-colors text-left">
                    <Award className="w-8 h-8 text-rose-400 mb-2" />
                    <h3 className="text-white font-semibold mb-1">Assignments</h3>
                    <p className="text-gray-400 text-sm">Create and grade assignments</p>
                  </button>
                  <button
                    onClick={() => setShowUploadModal(true)}
                    className="p-6 bg-white/5 rounded-xl hover:bg-white/10 transition-colors text-left"
                  >
                    <Clock className="w-8 h-8 text-rose-400 mb-2" />
                    <h3 className="text-white font-semibold mb-1">Upload Content</h3>
                    <p className="text-gray-400 text-sm">Add videos and materials</p>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {personalGrowthEnabled && viewMode === 'mentorship' && (
          <PersonalGrowthPrograms
            kind="mentorship"
            category={activeCategory}
            searchQuery={searchQuery}
            refreshKey={programRefreshKey}
            onPrepare={(blueprint) => {
              if (!user) {
                navigate('/signin');
                return;
              }
              setProgramEditor({ kind: 'mentorship', blueprint });
            }}
          />
        )}
      </div>

      {/* Toast for wishlist actions */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50">
          <div className="px-4 py-3 rounded-xl bg-gray-800/90 border border-white/10 text-white shadow-lg">
            {toastMessage}
          </div>
        </div>
      )}

      {programEditor && (
        <PersonalGrowthProgramEditorModal
          kind={programEditor.kind}
          blueprint={programEditor.blueprint}
          onClose={() => setProgramEditor(null)}
          onSaved={() => {
            setProgramEditor(null);
            setProgramRefreshKey((value) => value + 1);
          }}
        />
      )}

      {/* Upload Content Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="glass-effect p-6 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xl font-semibold text-white">{uploadBlueprintTitle ? 'Personal Growth workshop' : 'Create a Personal Growth course'}</h3>
                <p className="mt-1 text-sm text-gray-400">{uploadBlueprintTitle ? 'Submitting updates a matching published workshop, or creates it if none exists.' : 'Review the prefilled course and lesson plan, then submit it to Supabase to publish.'}</p>
              </div>
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadBlueprintId(null);
                  setUploadBlueprintTitle(null);
                  setUploadTitle('');
                  setUploadDescription('');
                  setUploadFile(null);
                  setUploadPreview(null);
                  setUploadThumbnail(null);
                  setUploadThumbnailPreview(null);
                  setUploadResourceFiles([]);
                  setUploadIntroContentUrl(null);
                  setUploadVideoId(null);
                  setUploadIntroVideoUrl(undefined);
                  setLessonVideos({});
                  setUploadCategory(defaultCourseCategory);
                  setUploadLearningFormat('Self-paced course');
                  setUploadCurriculum({ version: 1, lessons: [], resources: [] });
                  setUploadPrerequisites('');
                  setUploadTargetAudience('');
                  setUploadCourseDuration('');
                  setUploadLevel('All Levels');
                  setUploadLearningObjectives([]);
                  setUploadLearningObjectiveInput('');
                  setUploadFeatures([]);
                  setUploadFeatureInput('');
                  setUploadLessons('');
                  setUploadPrice(0);
                  setUploadError(null);
                  setUploadSuccess(false);
                  setUploadThumbnailMode('upload');
                  setUploadThumbnailUrl('');
                  setUploadThumbnailDragActive(false);
                  setUploadCurrency('UGX');
                }}
                className="p-1 hover:bg-gray-800 rounded transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-6">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Title *</label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                  placeholder="Enter a title for your course material"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Description</label>
                <textarea
                  rows={4}
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all resize-none"
                  placeholder="Describe your course material"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-white">Learning format</label>
                  <select value={uploadLearningFormat} onChange={(e) => setUploadLearningFormat(e.target.value)} className="w-full rounded-lg border border-gray-700 bg-gray-900 px-4 py-3 text-white">
                    <option>Self-paced course</option>
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-white">Estimated duration</label>
                  <input value={uploadCourseDuration} onChange={(e) => setUploadCourseDuration(e.target.value)} className="w-full rounded-lg border border-gray-700 bg-gray-900 px-4 py-3 text-white" placeholder="e.g. 6 lessons · approximately 3 hours" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-white">Prerequisites</label>
                  <textarea rows={3} value={uploadPrerequisites} onChange={(e) => setUploadPrerequisites(e.target.value)} className="w-full resize-none rounded-lg border border-gray-700 bg-gray-900 px-4 py-3 text-white" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-white">Target audience</label>
                  <textarea rows={3} value={uploadTargetAudience} onChange={(e) => setUploadTargetAudience(e.target.value)} className="w-full resize-none rounded-lg border border-gray-700 bg-gray-900 px-4 py-3 text-white" />
                </div>
              </div>

              <details className="rounded-xl border border-purple-300/20 bg-purple-300/5 p-4" open={uploadCurriculum.lessons.length > 0}>
                <summary className="cursor-pointer font-semibold text-white">Lesson plan ({uploadCurriculum.lessons.length} lessons) — click to review</summary>
                {uploadCurriculum.lessons.length > 0 ? (
                  <ol className="mt-4 space-y-3">
                    {uploadCurriculum.lessons.map((lesson, index) => (
                      <li key={lesson.title} className="rounded-lg border border-white/10 bg-black/20 p-4">
                        <div className="flex flex-wrap justify-between gap-2">
                          <h4 className="font-medium text-white">{index + 1}. {lesson.title}</h4>
                          <span className="text-xs text-gray-400">{lesson.duration}</span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-gray-300">{lesson.description}</p>
                        <p className="mt-2 text-sm leading-6 text-purple-200"><span className="font-semibold">Practice:</span> {lesson.practice}</p>
                        <div className="mt-4 border-t border-white/10 pt-4">
                          <p className="mb-3 text-sm font-medium text-white">Lesson video (optional)</p>
                          <MasterclassVideoSource
                            key={`${index}-${curriculumVersion}`}
                            userId={user!.id}
                            initialUrl={lesson.video_url}
                            processingSlot={`lesson-${index}`}
                            onProcessingChange={setVideoProcessing}
                            onReady={(video) => setLessonVideos((prev) => ({ ...prev, [index]: video }))}
                            onCleared={() =>
                              setLessonVideos((prev) => {
                                const next = { ...prev };
                                delete next[index];
                                return next;
                              })
                            }
                          />
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="mt-3 text-sm text-gray-400">Choose a curated blueprint to prefill the complete lesson plan.</p>}
                {uploadCurriculum.resources.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                    {uploadCurriculum.resources.map((resource) => (
                      <li key={resource.url}><a href={resource.url} target="_blank" rel="noreferrer" className="text-sm text-sky-300 underline underline-offset-4">{resource.title}</a></li>
                    ))}
                  </ul>
                )}
              </details>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <label className="mb-2 block text-sm font-medium text-white">Downloadable resources (optional)</label>
                <p className="mb-3 text-xs text-gray-400">Add PDFs or office documents. Files upload to the connected Backblaze B2 bucket when you submit.</p>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.some((file) => file.size > 25 * 1024 * 1024)) {
                      setUploadError('Each course resource must be smaller than 25MB.');
                      e.target.value = '';
                      return;
                    }
                    if (files.some((file) => !ALLOWED_RESOURCE_TYPES.has(file.type))) {
                      setUploadError('Course resources must be PDF, DOC, DOCX, PPT, PPTX, or TXT files.');
                      e.target.value = '';
                      return;
                    }
                    setUploadResourceFiles(files);
                    setUploadError(null);
                  }}
                  className="block w-full text-sm text-gray-300 file:mr-4 file:rounded-lg file:border-0 file:bg-purple-500/20 file:px-4 file:py-2 file:font-medium file:text-purple-200 hover:file:bg-purple-500/30"
                />
                {uploadResourceFiles.length > 0 && (
                  <ul className="mt-3 space-y-2 text-sm text-gray-300">
                    {uploadResourceFiles.map((file, index) => (
                      <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3">
                        <span className="truncate">{file.name}</span>
                        <button type="button" onClick={() => setUploadResourceFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))} className="shrink-0 text-rose-300 hover:text-rose-200">Remove</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Category</label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                >
                  <option value="" className="bg-gray-800">Select a category</option>
                  <option value="digital-marketing" className="bg-gray-800">Digital Marketing</option>
                  <option value="brand-ambassador" className="bg-gray-800">Brand Ambassador Skills</option>
                  <option value="media-communications" className="bg-gray-800">Communications</option>
                  <option value="media-production" className="bg-gray-800">Media Production</option>
                  <option value="art-&-design" className="bg-gray-800">Art & Design</option>
                  <option value="modelling" className="bg-gray-800">Modelling</option>
                  <option value="dance-&-choreography" className="bg-gray-800">Dance & Choreography</option>
                  <option value="acting" className="bg-gray-800">Acting</option>
                  <option value="critical-media-literacy" className="bg-gray-800">Critical Media Literacy</option>
                  <option value="film-video-production" className="bg-gray-800">Film & Video Production</option>
                  <option value="audio-production" className="bg-gray-800">Audio Production</option>
                  <option value="music" className="bg-gray-800">Music</option>
                  <option value="event-management" className="bg-gray-800">Event Management</option>
                  <option value="marketing-&-advertising" className="bg-gray-800">Marketing & Advertising</option>
                  <option value="AI-research-&-innovation" className="bg-gray-800">AI, Research & Innovation</option>
                  <option value="business-development" className="bg-gray-800">Business Development</option>
                  <option value="professional-development" className="bg-gray-800">Professional Development</option>
                  <option value="personal-development" className="bg-gray-800">Personal Development</option>
                  {personalGrowthEnabled && <option value="personal-growth" className="bg-gray-800">Personal Growth</option>}
                </select>
              </div>

              {/* Level */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Course Level</label>
                <select
                  value={uploadLevel}
                  onChange={(e) => setUploadLevel(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                >
                  <option value="Beginner" className="bg-gray-800">Beginner</option>
                  <option value="Intermediate" className="bg-gray-800">Intermediate</option>
                  <option value="Advanced" className="bg-gray-800">Advanced</option>
                  <option value="All Levels" className="bg-gray-800">All Levels</option>
                  <option value="Beginner to Intermediate" className="bg-gray-800">Beginner to Intermediate</option>
                  <option value="Beginner to Advanced" className="bg-gray-800">Beginner to Advanced</option>
                  <option value="Intermediate to Advanced" className="bg-gray-800">Intermediate to Advanced</option>
                </select>
              </div>

              {/* Learning Outcomes */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Learning Outcomes</label>
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={uploadLearningObjectiveInput}
                    onChange={(e) => setUploadLearningObjectiveInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (uploadLearningObjectiveInput.trim() && uploadLearningObjectives.length < 10) {
                          setUploadLearningObjectives([...uploadLearningObjectives, uploadLearningObjectiveInput.trim()]);
                          setUploadLearningObjectiveInput('');
                        }
                      }
                    }}
                    className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                    placeholder="Add a learning outcome and press Enter"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (uploadLearningObjectiveInput.trim() && uploadLearningObjectives.length < 10) {
                        setUploadLearningObjectives([...uploadLearningObjectives, uploadLearningObjectiveInput.trim()]);
                        setUploadLearningObjectiveInput('');
                      }
                    }}
                    className="px-4 py-3 bg-rose-500/20 text-rose-300 rounded-lg hover:bg-rose-500/30 transition-all"
                  >
                    Add
                  </button>
                </div>
                {uploadLearningObjectives.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {uploadLearningObjectives.map((objective, index) => (
                      <div
                        key={index}
                        className="px-3 py-1 bg-green-400/20 text-green-300 text-sm rounded-full flex items-center gap-2"
                      >
                        {objective}
                        <button
                          type="button"
                          onClick={() => {
                            setUploadLearningObjectives(uploadLearningObjectives.filter((_, i) => i !== index));
                          }}
                          className="text-green-300 hover:text-green-200"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Features */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Course Features</label>
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={uploadFeatureInput}
                    onChange={(e) => setUploadFeatureInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (uploadFeatureInput.trim() && uploadFeatures.length < 8) {
                          setUploadFeatures([...uploadFeatures, uploadFeatureInput.trim()]);
                          setUploadFeatureInput('');
                        }
                      }
                    }}
                    className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                    placeholder="Add a feature (e.g., Live Sessions) and press Enter"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (uploadFeatureInput.trim() && uploadFeatures.length < 8) {
                        setUploadFeatures([...uploadFeatures, uploadFeatureInput.trim()]);
                        setUploadFeatureInput('');
                      }
                    }}
                    className="px-4 py-3 bg-rose-500/20 text-rose-300 rounded-lg hover:bg-rose-500/30 transition-all"
                  >
                    Add
                  </button>
                </div>
                {uploadFeatures.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {uploadFeatures.map((feature, index) => (
                      <div
                        key={index}
                        className="px-3 py-1 bg-purple-400/20 text-purple-300 text-sm rounded-full flex items-center gap-2"
                      >
                        {feature}
                        <button
                          type="button"
                          onClick={() => {
                            setUploadFeatures(uploadFeatures.filter((_, i) => i !== index));
                          }}
                          className="text-purple-300 hover:text-purple-200"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Number of Lessons */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Number of Lessons</label>
                <input
                  type="number"
                  min="0"
                  value={uploadLessons}
                  onChange={(e) => setUploadLessons(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                  placeholder="Enter the number of lessons in this course"
                />
              </div>

              {/* Course Price & Currency */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Course Price - Optional</label>
                <p className="text-xs text-gray-400 mb-2">Leave at 0 for free courses</p>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={uploadPrice}
                      onChange={(e) => setUploadPrice(parseFloat(e.target.value) || 0)}
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                      placeholder="Enter course price (0 for free)"
                    />
                  </div>
                  <div className="flex-shrink-0">
                    <select
                      value={uploadCurrency}
                      onChange={(e) => setUploadCurrency(e.target.value)}
                      className="px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-rose-400 focus:border-transparent transition-all"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="UGX">UGX</option>
                      <option value="KES">KES</option>
                      <option value="CAD">CAD</option>
                      <option value="AUD">AUD</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Thumbnail Upload */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Course Thumbnail *</label>
                <p className="text-xs text-gray-400 mb-3">Upload an image or provide a URL</p>

                {/* Mode Selection */}
                <div className="flex gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setUploadThumbnailMode('upload')}
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      uploadThumbnailMode === 'upload'
                        ? 'bg-rose-500 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadThumbnailMode('url')}
                    className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                      uploadThumbnailMode === 'url'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    Use URL
                  </button>
                </div>

                {uploadThumbnailMode === 'upload' ? (
                  <>
                    <input
                      ref={uploadThumbnailInputRef}
                      type="file"
                      onChange={handleUploadThumbnailInputChange}
                      accept="image/*"
                      className="hidden"
                    />
                    <div
                      onDragEnter={handleUploadThumbnailDrag}
                      onDragLeave={handleUploadThumbnailDrag}
                      onDragOver={handleUploadThumbnailDrag}
                      onDrop={handleUploadThumbnailDrop}
                      className={`w-full px-6 pt-5 pb-6 border-2 border-dashed rounded-lg transition flex flex-col items-center justify-center gap-2 cursor-pointer ${
                        uploadThumbnailDragActive
                          ? 'border-rose-400 bg-rose-400/10'
                          : 'border-gray-600 hover:border-rose-400 hover:bg-rose-400/5'
                      }`}
                      onClick={() => uploadThumbnailInputRef.current?.click()}
                    >
                      <ImageIcon className={`w-12 h-12 ${uploadThumbnailDragActive ? 'text-rose-400' : 'text-gray-400'}`} />
                      <span className={`font-medium ${uploadThumbnailDragActive ? 'text-rose-400' : 'text-gray-300'}`}>
                        Click or drag to upload thumbnail image
                      </span>
                      <span className="text-sm text-gray-500">PNG, JPG, GIF, or WebP (max 10MB)</span>
                    </div>

                    {uploadThumbnail && (
                      <div className="mt-4 w-full">
                        <div className="flex items-center gap-3 p-3 bg-gray-900 rounded-lg border border-gray-700">
                          <ImageIcon className="w-8 h-8 text-blue-400 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{uploadThumbnail.name}</p>
                            <p className="text-xs text-gray-400">{(uploadThumbnail.size / 1024 / 1024).toFixed(2)} MB</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadThumbnail(null);
                              setUploadThumbnailPreview(null);
                            }}
                            className="p-1 hover:bg-gray-800 rounded transition-colors flex-shrink-0"
                          >
                            <X className="w-4 h-4 text-gray-400" />
                          </button>
                        </div>

                        {uploadThumbnailPreview && (
                          <div className="mt-3 w-full h-40 rounded-lg overflow-hidden border border-gray-700">
                            <img
                              src={uploadThumbnailPreview}
                              alt="Thumbnail Preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-3">
                    <input
                      type="url"
                      value={uploadThumbnailUrl}
                      onChange={(e) => setUploadThumbnailUrl(e.target.value)}
                      placeholder="https://example.com/image.jpg"
                      className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                    />
                    {uploadThumbnailUrl && (
                      <img
                        src={uploadThumbnailUrl}
                        alt="Thumbnail preview"
                        className="w-full h-40 object-cover rounded-lg border border-gray-700"
                        onError={() => {
                          // Handle broken image
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Video Upload with Mux */}
              <div>
                <label className="block text-sm font-medium text-white mb-2">Course intro video</label>
                <p className="text-xs text-gray-400 mb-3">Optional. Your complete structured lesson plan is included; add video now or later.</p>

                <MasterclassVideoSource
                  key={`intro-${curriculumVersion}`}
                  userId={user!.id}
                  initialUrl={uploadIntroVideoUrl}
                  processingSlot="intro"
                  onProcessingChange={setVideoProcessing}
                  onReady={(video) => {
                    setUploadIntroContentUrl(toContentUrl(video));
                    setUploadVideoId(video.kind === 'mux' ? video.videoUploadId : null);
                    setUploadVideoDuration(video.kind === 'mux' ? video.duration || null : null);
                  }}
                  onCleared={() => {
                    setUploadIntroContentUrl(null);
                    setUploadVideoId(null);
                    setUploadVideoDuration(null);
                  }}
                />
              </div>

              {/* Error Message */}
              {uploadError && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
                  <p className="text-red-400 text-sm">{uploadError}</p>
                </div>
              )}

              {/* Success Message */}
              {uploadSuccess && (
                <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                  <p className="text-green-400 text-sm">Course saved and published with its complete lesson plan.</p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={uploadLoading || isAnyVideoProcessing}
                className="w-full py-3 bg-gradient-to-r from-rose-500 to-purple-600 text-white font-semibold rounded-xl hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploadLoading ? 'Saving course...' : uploadBlueprintTitle ? 'Save workshop' : 'Submit course to Supabase'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manage Courses Modal */}
      {showManageCoursesModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="glass-effect p-6 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-semibold text-white">Manage Your Courses</h3>
              <button
                onClick={() => setShowManageCoursesModal(false)}
                className="p-1 hover:bg-gray-800 rounded transition-colors"
              >
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>

            {loadingUserCourses ? (
              <div className="text-center py-12">
                <p className="text-gray-400">Loading your courses...</p>
              </div>
            ) : userCourses.length > 0 ? (
              <div className="grid gap-6">
                {userCourses.map((course) => {
                  const deletionInfo = getDeletionInfo(course.status || 'draft', course.deleted_at || null, course.auto_delete_at || null, course.saved || false);

                  return (
                    <div key={course.id} className="glass-effect rounded-xl overflow-hidden border border-gray-700 p-4">
                      {/* Deletion Countdown */}
                      {deletionInfo.isDeletedPending && course.auto_delete_at && (
                        <div className="mb-4">
                          <ContentCountdownTimer
                            autoDeleteAt={course.auto_delete_at}
                            onSave={() => handleSaveCourse(course.id)}
                            isSaving={savingContentId === course.id}
                          />
                        </div>
                      )}

                      <div className="flex gap-4">
                        {/* Thumbnail */}
                        <div className="flex-shrink-0">
                          <img
                            src={course.thumbnail_url}
                            alt={course.title}
                            className="w-32 h-24 object-cover rounded-lg"
                          />
                        </div>

                        {/* Course Info */}
                        <div className="flex-grow">
                          <h4 className="text-lg font-semibold text-white mb-1">{course.title}</h4>
                          <p className="text-gray-400 text-sm mb-2">{course.description}</p>
                          <div className="flex items-center gap-4 text-xs text-gray-400">
                            {course.category && (
                              <span className="px-2 py-1 bg-purple-400/20 text-purple-300 rounded">
                                {course.category}
                              </span>
                            )}
                            {course.level && (
                              <span className="px-2 py-1 bg-blue-400/20 text-blue-300 rounded">
                                {course.level}
                              </span>
                            )}
                            {course.lessons_count && course.lessons_count > 0 && (
                              <span>{course.lessons_count} lessons</span>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-col gap-2 flex-shrink-0">
                          {course.status !== 'pending_deletion' && (
                            <button
                              onClick={() => handleEditCourseOpen(course)}
                              className="p-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all"
                              title="Edit course"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {course.status !== 'pending_deletion' && (
                            <button
                              onClick={() => handleDeleteCourse(course.id)}
                              disabled={deletingContentId === course.id}
                              className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-all disabled:opacity-50"
                              title="Delete course"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          {course.status === 'pending_deletion' && (
                            <span className="text-xs text-yellow-400 whitespace-nowrap">Pending deletion</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12">
                <BookOpen className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 mb-4">You haven't uploaded any courses yet.</p>
                <button
                  onClick={() => {
                    setShowManageCoursesModal(false);
                    setShowUploadModal(true);
                  }}
                  className="px-6 py-2 bg-gradient-to-r from-rose-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-all"
                >
                  Upload Your First Course
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      {editingCourse && (
        <EditMasterclassContentModal
          isOpen={!!editingCourse}
          title={editingCourse.title}
          description={editingCourse.description}
          category={editingCourse.category}
          level={editingCourse.level}
          learningOutcomes={editingCourse.learning_outcomes}
          features={editingCourse.features}
          lessonsCount={editingCourse.lessons_count}
          isPremium={editingCourse.is_premium}
          status={editingCourse.status}
          thumbnailUrl={editingCourse.thumbnail_url}
          contentUrl={editingCourse.content_url || undefined}
          coursePrice={editingCourse.course_price}
          courseCurrency={editingCourse.course_currency || 'UGX'}
          userId={user?.id}
          onSave={handleEditCourseSave}
          onDelete={() => handleDeleteCourse(editingCourse.id)}
          onClose={handleEditCourseClose}
          isSaving={isSaving}
          isDeleting={isDeleting}
          error={editError}
        />
      )}

      {/* Enrollment Modal */}
      {showEnrollmentModal && enrollmentCourse && (
        <EnrollmentModal
          course={{
            id: enrollmentCourse.id,
            title: enrollmentCourse.title,
            thumbnail_url: enrollmentCourse.thumbnail_url,
            is_premium: enrollmentCourse.is_premium,
            creator: enrollmentCourse.creator,
          }}
          isOpen={showEnrollmentModal}
          onClose={() => {
            setShowEnrollmentModal(false);
            setEnrollmentCourse(null);
          }}
          onEnrollmentComplete={() => {
            setShowEnrollmentModal(false);
            setEnrollmentCourse(null);
          }}
        />
      )}
    </div>
  );
}
