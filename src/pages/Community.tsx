import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  Send,
  Image as ImageIcon,
  Link as LinkIcon,
  Sparkles,
  MoreHorizontal,
  Trash2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Post {
  id: string;
  user_id: string;
  content: string;
  image_url: string | null;
  activity_type: string;
  author_name: string | null;
  author_avatar: string | null;
  created_at: string;
  likesCount: number;
  commentsCount: number;
  liked: boolean;
}

interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  authorName: string;
  authorAvatar: string | null;
}

const Community = () => {
  const { user, profile, isAdmin } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [newContent, setNewContent] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [showImageInput, setShowImageInput] = useState(false);
  const [posting, setPosting] = useState(false);

  // Comments state
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [commentsMap, setCommentsMap] = useState<Record<string, Comment[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [loadingComments, setLoadingComments] = useState<Set<string>>(new Set());

  const fetchPosts = async () => {
    if (!user) return;

    const { data: postsData } = await supabase
      .from("community_posts")
      .select("*")
      .eq("status", "published")
      .order("pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);

    if (!postsData) { setLoading(false); return; }

    const postIds = postsData.map((p) => p.id);

    const [likesRes, myLikesRes, commentsCountRes] = await Promise.all([
      supabase.from("post_likes").select("post_id").in("post_id", postIds),
      supabase.from("post_likes").select("post_id").eq("user_id", user.id).in("post_id", postIds),
      supabase.from("post_comments").select("post_id").in("post_id", postIds),
    ]);

    const likeCounts: Record<string, number> = {};
    (likesRes.data || []).forEach((l) => { likeCounts[l.post_id] = (likeCounts[l.post_id] || 0) + 1; });

    const myLikedSet = new Set((myLikesRes.data || []).map((l) => l.post_id));

    const commentCounts: Record<string, number> = {};
    (commentsCountRes.data || []).forEach((c) => { commentCounts[c.post_id] = (commentCounts[c.post_id] || 0) + 1; });

    setPosts(
      postsData.map((p) => ({
        id: p.id,
        user_id: p.user_id,
        content: p.content,
        image_url: p.image_url,
        activity_type: p.activity_type,
        author_name: p.author_name,
        author_avatar: p.author_avatar,
        created_at: p.created_at,
        likesCount: likeCounts[p.id] || 0,
        commentsCount: commentCounts[p.id] || 0,
        liked: myLikedSet.has(p.id),
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    fetchPosts();
  }, [user]);

  const createPost = async () => {
    if (!user || !profile || !newContent.trim()) return;
    setPosting(true);

    const { error } = await supabase.from("community_posts").insert({
      user_id: user.id,
      content: newContent.trim(),
      image_url: newImageUrl.trim() || null,
      activity_type: "post",
      author_name: profile.name,
      author_avatar: profile.avatar_url,
    });

    if (error) {
      toast.error("Erro ao publicar");
    } else {
      toast.success("Publicação criada! ✨");
      setNewContent("");
      setNewImageUrl("");
      setShowImageInput(false);
      fetchPosts();
    }
    setPosting(false);
  };

  const toggleLike = async (postId: string) => {
    if (!user) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;

    if (post.liked) {
      await supabase.from("post_likes").delete().eq("user_id", user.id).eq("post_id", postId);
    } else {
      await supabase.from("post_likes").insert({ user_id: user.id, post_id: postId });
    }

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, liked: !p.liked, likesCount: p.liked ? p.likesCount - 1 : p.likesCount + 1 }
          : p
      )
    );
  };

  const toggleComments = async (postId: string) => {
    const expanded = new Set(expandedComments);
    if (expanded.has(postId)) {
      expanded.delete(postId);
      setExpandedComments(expanded);
      return;
    }
    expanded.add(postId);
    setExpandedComments(expanded);

    if (!commentsMap[postId]) {
      await loadComments(postId);
    }
  };

  const loadComments = async (postId: string) => {
    setLoadingComments((prev) => new Set(prev).add(postId));

    const { data } = await supabase
      .from("post_comments")
      .select("id, post_id, user_id, content, created_at")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });

    if (data && data.length > 0) {
      const userIds = [...new Set(data.map((c) => c.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, name, avatar_url")
        .in("id", userIds);

      const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

      setCommentsMap((prev) => ({
        ...prev,
        [postId]: data.map((c) => ({
          ...c,
          authorName: profileMap.get(c.user_id)?.name || "Aluno",
          authorAvatar: profileMap.get(c.user_id)?.avatar_url || null,
        })),
      }));
    } else {
      setCommentsMap((prev) => ({ ...prev, [postId]: [] }));
    }

    setLoadingComments((prev) => { const n = new Set(prev); n.delete(postId); return n; });
  };

  const submitComment = async (postId: string) => {
    const text = commentInputs[postId]?.trim();
    if (!text || !user) return;

    const { error } = await supabase.from("post_comments").insert({
      post_id: postId,
      user_id: user.id,
      content: text,
    });

    if (error) {
      toast.error("Erro ao comentar");
      return;
    }

    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
    await loadComments(postId);
    setPosts((prev) =>
      prev.map((p) => p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p)
    );
  };

  const deletePost = async (postId: string) => {
    await supabase.from("post_likes").delete().eq("post_id", postId);
    await supabase.from("post_comments").delete().eq("post_id", postId);
    await supabase.from("community_posts").delete().eq("id", postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    toast.success("Publicação removida");
  };

  const deleteComment = async (commentId: string, postId: string) => {
    await supabase.from("post_comments").delete().eq("id", commentId);
    await loadComments(postId);
    setPosts((prev) =>
      prev.map((p) => p.id === postId ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) } : p)
    );
    toast.success("Comentário removido");
  };

  const getInitials = (name: string | null) =>
    (name || "A").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-2xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Comunidade</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-2xl mx-auto space-y-6">
        {/* Create Post */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex gap-3">
            <Avatar className="h-10 w-10 flex-shrink-0">
              <AvatarImage src={profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-primary/20 text-primary text-xs">
                {getInitials(profile?.name || null)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-3">
              <Textarea
                placeholder="Compartilhe algo com a comunidade... ✨"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="bg-muted border-0 resize-none min-h-[80px] text-sm placeholder:text-muted-foreground"
              />
              {showImageInput && (
                <Input
                  placeholder="Cole a URL da imagem..."
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  className="bg-muted border-0 text-sm"
                />
              )}
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setShowImageInput(!showImageInput)}
                  >
                    <ImageIcon className="h-4 w-4 text-primary" />
                  </Button>
                </div>
                <Button
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={createPost}
                  disabled={posting || !newContent.trim()}
                >
                  <Send className="h-3 w-3" />
                  Publicar
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Feed */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 rounded-xl bg-card animate-pulse" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16 bg-card rounded-xl border border-border">
            <MessageCircle className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">Nenhuma publicação ainda.</p>
            <p className="text-xs text-muted-foreground mt-1">Seja a primeira a compartilhar! ✨</p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <div key={post.id} className="bg-card rounded-xl border border-border overflow-hidden">
                {/* Post Header */}
                <div className="flex items-center justify-between p-4 pb-2">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={post.author_avatar || undefined} />
                      <AvatarFallback className="bg-primary/20 text-primary text-[10px]">
                        {getInitials(post.author_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-foreground">{post.author_name || "Aluno"}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  {(post.user_id === user?.id || isAdmin) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-card border-border">
                        <DropdownMenuItem
                          onClick={() => deletePost(post.id)}
                          className="text-destructive focus:text-destructive gap-2 text-xs"
                        >
                          <Trash2 className="h-3 w-3" />
                          Excluir publicação
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                {/* Post Content */}
                <div className="px-4 pb-3">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{post.content}</p>
                </div>

                {/* Post Image */}
                {post.image_url && (
                  <div className="px-4 pb-3">
                    <img
                      src={post.image_url}
                      alt="Post"
                      className="w-full rounded-lg object-cover max-h-96"
                      loading="lazy"
                    />
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-1 px-4 pb-3 border-t border-border pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`h-8 text-xs gap-1.5 ${post.liked ? "text-primary" : "text-muted-foreground"}`}
                    onClick={() => toggleLike(post.id)}
                  >
                    <Heart className={`h-4 w-4 ${post.liked ? "fill-primary" : ""}`} />
                    {post.likesCount > 0 && post.likesCount}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs gap-1.5 text-muted-foreground"
                    onClick={() => toggleComments(post.id)}
                  >
                    <MessageCircle className="h-4 w-4" />
                    {post.commentsCount > 0 && post.commentsCount}
                    {expandedComments.has(post.id) ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </Button>
                </div>

                {/* Comments Section */}
                {expandedComments.has(post.id) && (
                  <div className="border-t border-border px-4 py-3 space-y-3">
                    {loadingComments.has(post.id) ? (
                      <div className="h-8 bg-muted animate-pulse rounded" />
                    ) : (
                      <>
                        {(commentsMap[post.id] || []).map((comment) => (
                          <div key={comment.id} className="flex gap-2">
                            <Avatar className="h-7 w-7 flex-shrink-0">
                              <AvatarImage src={comment.authorAvatar || undefined} />
                              <AvatarFallback className="bg-muted text-[8px]">
                                {getInitials(comment.authorName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 bg-muted rounded-lg px-3 py-2">
                              <div className="flex items-center justify-between">
                                <p className="text-xs font-medium text-foreground">{comment.authorName}</p>
                                {(comment.user_id === user?.id || isAdmin) && (
                                  <button
                                    onClick={() => deleteComment(comment.id, post.id)}
                                    className="text-muted-foreground hover:text-destructive transition-colors"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                              <p className="text-xs text-foreground/80 mt-0.5">{comment.content}</p>
                              <p className="text-[9px] text-muted-foreground mt-1">
                                {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true, locale: ptBR })}
                              </p>
                            </div>
                          </div>
                        ))}
                      </>
                    )}

                    {/* Comment Input */}
                    <div className="flex gap-2 items-end">
                      <Avatar className="h-7 w-7 flex-shrink-0">
                        <AvatarImage src={profile?.avatar_url || undefined} />
                        <AvatarFallback className="bg-primary/20 text-primary text-[8px]">
                          {getInitials(profile?.name || null)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 flex gap-2">
                        <Input
                          placeholder="Escreva um comentário..."
                          value={commentInputs[post.id] || ""}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              submitComment(post.id);
                            }
                          }}
                          className="bg-muted border-0 h-8 text-xs"
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 flex-shrink-0"
                          onClick={() => submitComment(post.id)}
                          disabled={!commentInputs[post.id]?.trim()}
                        >
                          <Send className="h-3 w-3 text-primary" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Community;
