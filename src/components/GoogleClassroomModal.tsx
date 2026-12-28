import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Loader2,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  createClassroomAnnouncement,
  createClassroomCourse,
  deleteClassroomAnnouncement,
  deleteClassroomCourse,
  formatWorkspaceAuthError,
  hasLiveGoogleOAuthToken,
  listClassroomAnnouncements,
  listClassroomCourses,
  listClassroomCourseWork,
  listClassroomMaterials,
  signInWithGoogleForDocs,
  type FriendlyAuthError,
  type GoogleClassroomAnnouncement,
  type GoogleClassroomCourse,
  type GoogleClassroomCourseWork,
  type GoogleClassroomMaterial,
} from '../lib/googleWorkspace';
import { safeExternalUrl } from '../lib/safeUrl';
import { WorkspaceAccountChip, WorkspaceAuthGate, WorkspaceConfirmDialog } from './WorkspaceAuthGate';

interface GoogleClassroomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat?: (prompt: string) => void;
}

type ConfirmAction =
  | { kind: 'post-announcement'; course: GoogleClassroomCourse; text: string }
  | { kind: 'delete-announcement'; course: GoogleClassroomCourse; announcement: GoogleClassroomAnnouncement }
  | { kind: 'delete-course'; course: GoogleClassroomCourse }
  | null;

export const GoogleClassroomModal: React.FC<GoogleClassroomModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
}) => {
  const [hasToken, setHasToken] = useState(() => hasLiveGoogleOAuthToken('classroom'));
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | FriendlyAuthError | null>(null);

  const [courses, setCourses] = useState<GoogleClassroomCourse[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [courseError, setCourseError] = useState<string | null>(null);

  const [selectedCourse, setSelectedCourse] = useState<GoogleClassroomCourse | null>(null);
  const [subTab, setSubTab] = useState<'coursework' | 'announcements' | 'materials'>('coursework');
  const [courseWork, setCourseWork] = useState<GoogleClassroomCourseWork[]>([]);
  const [announcements, setAnnouncements] = useState<GoogleClassroomAnnouncement[]>([]);
  const [materials, setMaterials] = useState<GoogleClassroomMaterial[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseSection, setNewCourseSection] = useState('');
  const [isCreatingCourse, setIsCreatingCourse] = useState(false);

  const [newAnnouncementText, setNewAnnouncementText] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [isMutating, setIsMutating] = useState(false);

  const loadCourses = useCallback(async () => {
    setIsLoadingCourses(true);
    setCourseError(null);
    try {
      const items = await listClassroomCourses();
      setCourses(items);
      setHasToken(true);
    } catch (err: any) {
      const msg = String(err?.message || 'Unable to load Classroom courses.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') {
        setHasToken(false);
        setCourses([]);
        setSelectedCourse(null);
        setAuthError(
          msg === 'AUTH_EXPIRED'
            ? 'Your Google session expired. Please sign in again to access Google Classroom.'
            : null
        );
      } else {
        setCourseError(msg);
      }
    } finally {
      setIsLoadingCourses(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const live = hasLiveGoogleOAuthToken('classroom');
    setHasToken(live);
    setAuthError(null);
    setNotice(null);
    if (live) void loadCourses();
  }, [isOpen, loadCourses]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmAction) setConfirmAction(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmAction, onClose]);

  if (!isOpen) return null;

  const handleConnect = async () => {
    setIsConnecting(true);
    setAuthError(null);
    try {
      await signInWithGoogleForDocs('classroom');
      setHasToken(true);
      await loadCourses();
    } catch (err: any) {
      setAuthError(formatWorkspaceAuthError(err));
    } finally {
      setIsConnecting(false);
    }
  };

  const loadCourseTabData = async (
    course: GoogleClassroomCourse,
    tab: 'coursework' | 'announcements' | 'materials'
  ) => {
    setSelectedCourse(course);
    setSubTab(tab);
    setDetailError(null);
    setIsLoadingDetail(true);
    try {
      if (tab === 'coursework') {
        setCourseWork(await listClassroomCourseWork(course.id));
      } else if (tab === 'announcements') {
        setAnnouncements(await listClassroomAnnouncements(course.id));
      } else {
        setMaterials(await listClassroomMaterials(course.id));
      }
    } catch (err: any) {
      const msg = String(err?.message || 'Could not load course details.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setDetailError(msg);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim() || isCreatingCourse) return;
    setIsCreatingCourse(true);
    setCourseError(null);
    try {
      const created = await createClassroomCourse({
        name: newCourseName.trim(),
        section: newCourseSection.trim() || undefined,
      });
      setShowCreateCourse(false);
      setNewCourseName('');
      setNewCourseSection('');
      await loadCourses();
      setNotice(`Created course "${created.name}".`);
      await loadCourseTabData(created, 'coursework');
    } catch (err: any) {
      const msg = String(err?.message || 'Could not create course.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setCourseError(msg);
    } finally {
      setIsCreatingCourse(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!confirmAction || isMutating) return;
    setIsMutating(true);
    setDetailError(null);
    setNotice(null);
    try {
      if (confirmAction.kind === 'post-announcement') {
        const created = await createClassroomAnnouncement(confirmAction.course.id, confirmAction.text);
        setAnnouncements((prev) => [created, ...prev]);
        setNewAnnouncementText('');
        setNotice(`Posted announcement to "${confirmAction.course.name}".`);
      } else if (confirmAction.kind === 'delete-announcement') {
        await deleteClassroomAnnouncement(confirmAction.course.id, confirmAction.announcement.id);
        setAnnouncements((prev) => prev.filter((a) => a.id !== confirmAction.announcement.id));
        setNotice('Deleted announcement.');
      } else if (confirmAction.kind === 'delete-course') {
        await deleteClassroomCourse(confirmAction.course.id);
        setCourses((prev) => prev.filter((c) => c.id !== confirmAction.course.id));
        if (selectedCourse?.id === confirmAction.course.id) setSelectedCourse(null);
        setNotice(`Deleted course "${confirmAction.course.name}".`);
      }
      setConfirmAction(null);
    } catch (err: any) {
      const msg = String(err?.message || 'Operation failed.');
      if (msg === 'AUTH_REQUIRED' || msg === 'AUTH_EXPIRED') setHasToken(false);
      else setDetailError(msg);
      setConfirmAction(null);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#1e1f20] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-classroom-modal-title"
    >
      <div className="w-full h-[100dvh] bg-white dark:bg-[#1e1f20] flex flex-col overflow-hidden pt-safe pb-safe">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-green-50 dark:bg-green-500/15 flex items-center justify-center text-green-700 dark:text-green-300 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="google-classroom-modal-title" className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Google Classroom
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8e918f] truncate">
                View classes, assignments, announcements, and course materials
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasToken && <WorkspaceAccountChip />}
            {hasToken && (
              <button
                type="button"
                onClick={() => setShowCreateCourse((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Course</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Google Classroom"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5] flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!hasToken ? (
          <WorkspaceAuthGate
            icon={<GraduationCap className="w-7 h-7" />}
            iconBgClass="bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-300"
            title="Connect Google Classroom"
            description="Sign in with your Google account to view and manage your classes inside Friday."
            capabilities={[
              'Browse your active courses and coursework',
              'Read announcements and materials into chat',
              'Post announcements or coursework with confirmation',
            ]}
            error={authError}
            isConnecting={isConnecting}
            onConnect={() => void handleConnect()}
          />
        ) : (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            <div className="w-full lg:w-80 xl:w-96 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 flex flex-col min-h-0 max-h-[40dvh] lg:max-h-none shrink-0">
              <div className="p-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#c4c7c5]">Your Courses</span>
                <button
                  type="button"
                  onClick={() => void loadCourses()}
                  disabled={isLoadingCourses}
                  aria-label="Refresh courses"
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-slate-600 dark:text-[#c4c7c5]"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingCourses ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {showCreateCourse && (
                <form
                  onSubmit={handleCreateCourse}
                  className="p-3 border-b border-slate-200 dark:border-white/10 bg-green-50/50 dark:bg-green-950/20 space-y-2 shrink-0"
                >
                  <input
                    type="text"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    placeholder="Course name"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-green-600"
                  />
                  <input
                    type="text"
                    value={newCourseSection}
                    onChange={(e) => setNewCourseSection(e.target.value)}
                    placeholder="Section (optional)"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-green-600"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowCreateCourse(false)} className="px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-[#c4c7c5]">
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!newCourseName.trim() || isCreatingCourse}
                      className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      {isCreatingCourse && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Create</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll p-2 space-y-1">
                {courseError && (
                  <div className="m-1 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                    <div>{courseError}</div>
                    <button type="button" onClick={() => void loadCourses()} className="underline font-semibold">
                      Retry
                    </button>
                  </div>
                )}
                {isLoadingCourses && courses.length === 0 ? (
                  <div className="p-2 space-y-2">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-14 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse" />
                    ))}
                  </div>
                ) : courses.length === 0 && !courseError ? (
                  <div className="p-6 text-center space-y-2">
                    <GraduationCap className="w-8 h-8 mx-auto text-slate-300 dark:text-white/20" />
                    <div className="text-xs font-medium text-slate-700 dark:text-[#c4c7c5]">No courses found</div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">
                      Join a class in Google Classroom or create a new course above.
                    </p>
                  </div>
                ) : (
                  courses.map((course) => {
                    const active = selectedCourse?.id === course.id;
                    return (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => void loadCourseTabData(course, subTab)}
                        className={`w-full text-left p-3 rounded-2xl border transition flex items-start gap-2.5 ${
                          active
                            ? 'bg-green-50 dark:bg-green-500/15 border-green-300 dark:border-green-400/40'
                            : 'bg-transparent hover:bg-slate-50 dark:hover:bg-white/5 border-transparent'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4 text-green-700 dark:text-green-300 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{course.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-[#8e918f] truncate">
                            {[course.section, course.courseState].filter(Boolean).join(' · ') || 'Google Classroom'}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-[#1e1f20]">
              {notice && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 shrink-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              {!selectedCourse ? (
                <div className="flex-1 flex items-center justify-center p-8 text-center">
                  <div className="max-w-sm space-y-2">
                    <GraduationCap className="w-10 h-10 mx-auto text-slate-300 dark:text-white/20" />
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-white">Select a course</h3>
                    <p className="text-xs text-slate-500 dark:text-[#8e918f]">
                      Pick a class on the left to browse assignments, announcements, and course materials.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                        {selectedCourse.name}
                      </h3>
                      {selectedCourse.section && (
                        <p className="text-[11px] text-slate-500 dark:text-[#8e918f]">{selectedCourse.section}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(() => {
                        const safeUrl = safeExternalUrl(selectedCourse.alternateLink);
                        if (!safeUrl) return null;
                        return (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#282a2c] dark:hover:bg-[#37393b] text-xs font-medium text-slate-700 dark:text-[#c4c7c5] inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </a>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete-course', course: selectedCourse })}
                        aria-label={`Delete ${selectedCourse.name}`}
                        className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Separate sub-resource tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {[
                      { id: 'coursework' as const, label: 'Assignments', icon: <BookOpen className="w-3.5 h-3.5" /> },
                      { id: 'announcements' as const, label: 'Announcements', icon: <Megaphone className="w-3.5 h-3.5" /> },
                      { id: 'materials' as const, label: 'Materials', icon: <GraduationCap className="w-3.5 h-3.5" /> },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void loadCourseTabData(selectedCourse, t.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap border transition ${
                          subTab === t.id
                            ? 'bg-green-600 text-white border-green-600'
                            : 'bg-slate-50 dark:bg-[#131314] text-slate-700 dark:text-[#c4c7c5] border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {t.icon}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>

                  {detailError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 shrink-0">
                      {detailError}
                    </div>
                  )}

                  {subTab === 'announcements' && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newAnnouncementText.trim()) return;
                        setConfirmAction({
                          kind: 'post-announcement',
                          course: selectedCourse,
                          text: newAnnouncementText.trim(),
                        });
                      }}
                      className="flex items-start gap-2 shrink-0"
                    >
                      <textarea
                        rows={2}
                        value={newAnnouncementText}
                        onChange={(e) => setNewAnnouncementText(e.target.value)}
                        placeholder="Write an announcement for this class..."
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none focus:border-green-600 resize-none"
                      />
                      <button
                        type="submit"
                        disabled={!newAnnouncementText.trim()}
                        className="px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-45 text-white text-xs font-semibold shrink-0"
                      >
                        Post
                      </button>
                    </form>
                  )}

                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mobile-scroll space-y-2.5 pr-1">
                    {isLoadingDetail ? (
                      <div className="flex items-center justify-center py-10 gap-2 text-xs text-slate-500 dark:text-[#8e918f]">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading...</span>
                      </div>
                    ) : subTab === 'coursework' ? (
                      courseWork.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-[#8e918f]">No assignments found in this course.</div>
                      ) : (
                        courseWork.map((item) => (
                          <div key={item.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white">{item.title}</div>
                              {item.dueDateLabel && (
                                <span className="text-[11px] font-mono text-amber-600 dark:text-amber-300 shrink-0">Due {item.dueDateLabel}</span>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-xs text-slate-600 dark:text-[#c4c7c5] whitespace-pre-wrap">{item.description}</p>
                            )}
                            <div className="flex items-center gap-2 pt-1">
                              {(() => {
                                const safeUrl = safeExternalUrl(item.alternateLink);
                                if (!safeUrl) return null;
                                return (
                                  <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-green-700 dark:text-green-300 inline-flex items-center gap-1 hover:underline">
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Open</span>
                                  </a>
                                );
                              })()}
                              {onSendToChat && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSendToChat(
                                      `Help me plan and understand this Google Classroom assignment from "${selectedCourse.name}":\n\nTitle: ${item.title}\nDue: ${item.dueDateLabel || 'None'}\n${item.description || ''}`
                                    )
                                  }
                                  className="text-[11px] text-slate-600 dark:text-[#c4c7c5] inline-flex items-center gap-1 hover:underline"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>Ask Friday</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )
                    ) : subTab === 'announcements' ? (
                      announcements.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-[#8e918f]">No announcements yet.</div>
                      ) : (
                        announcements.map((ann) => (
                          <div key={ann.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 space-y-2">
                            <p className="text-xs text-slate-800 dark:text-[#e3e3e3] whitespace-pre-wrap leading-relaxed">{ann.text}</p>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#8e918f]">
                              <span>{ann.updateTime ? new Date(ann.updateTime).toLocaleString() : 'Announcement'}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    kind: 'delete-announcement',
                                    course: selectedCourse,
                                    announcement: ann,
                                  })
                                }
                                className="text-rose-600 dark:text-rose-400 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))
                      )
                    ) : materials.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-[#8e918f]">No course materials found.</div>
                    ) : (
                      materials.map((mat) => (
                        <div key={mat.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#131314] border border-slate-200 dark:border-white/10 space-y-1.5">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">{mat.title}</div>
                          {mat.description && (
                            <p className="text-xs text-slate-600 dark:text-[#c4c7c5] whitespace-pre-wrap">{mat.description}</p>
                          )}
                          {(() => {
                            const safeUrl = safeExternalUrl(mat.alternateLink);
                            if (!safeUrl) return null;
                            return (
                              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-green-700 dark:text-green-300 inline-flex items-center gap-1 hover:underline">
                                <ExternalLink className="w-3 h-3" />
                                <span>Open</span>
                              </a>
                            );
                          })()}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {confirmAction && (
        <WorkspaceConfirmDialog
          title={
            confirmAction.kind === 'post-announcement'
              ? 'Post announcement?'
              : confirmAction.kind === 'delete-announcement'
              ? 'Delete announcement?'
              : 'Delete course?'
          }
          description={
            confirmAction.kind === 'post-announcement'
              ? `Post this announcement to "${confirmAction.course.name}"?`
              : confirmAction.kind === 'delete-announcement'
              ? `Permanently remove this announcement from "${confirmAction.course.name}"?`
              : `Delete "${confirmAction.course.name}" from Google Classroom? This cannot be undone.`
          }
          confirmLabel={confirmAction.kind === 'post-announcement' ? 'Confirm Post' : 'Delete'}
          tone={confirmAction.kind === 'post-announcement' ? 'primary' : 'danger'}
          isBusy={isMutating}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => void handleConfirmExecute()}
        />
      )}
    </div>
  );
};
