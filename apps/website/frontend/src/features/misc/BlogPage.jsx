import React, { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import { contentService, getErrorMessage } from "../../services/contentService.js";
import {
  BookOpen, Calendar, Clock, User, ArrowRight, Search, ChevronRight,
  Tag, Share2, Sparkles, X, CheckCircle2, Store, Navigation, Bike, Repeat, ShoppingBasket, Send, Loader2
} from "lucide-react";

function normalizePost(post) {
  if (!post) return null;
  const dateStr = post.publishedAt || post.createdAt;
  let formattedDate = "Recent";
  if (dateStr) {
    try {
      formattedDate = new Date(dateStr).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (_) {}
  }

  return {
    ...post,
    id: post.id || post.slug,
    title: post.title || "",
    slug: post.slug || "",
    category: post.category || "General",
    readTime: post.readTimeMinutes ? `${post.readTimeMinutes} min read` : (post.readTime || "5 min read"),
    date: formattedDate,
    author: post.authorName || post.author || "FillCarts Editorial Team",
    authorRole: post.authorRole || "Contributor",
    img: post.coverImageUrl || post.img || "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=800&auto=format&fit=crop&q=80",
    featured: Boolean(post.isFeatured || post.featured),
    excerpt: post.excerpt || "",
    content: post.content || post.excerpt || "",
  };
}

export default function BlogPage() {
  const { slug: routeSlug } = useParams();

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [categories, setCategories] = useState(["All"]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedArticle, setSelectedArticle] = useState(null);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [articleError, setArticleError] = useState(null);

  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterError, setNewsletterError] = useState(null);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadBlogs() {
      setLoading(true);
      setError(null);
      try {
        const res = await contentService.getBlogs({
          category: selectedCategory !== "All" ? selectedCategory : undefined,
        });
        if (isMounted) {
          const normalized = (res.posts || []).map(normalizePost);
          setPosts(normalized);
          if (res.categories && res.categories.length > 0) {
            const allCats = ["All", ...res.categories.filter((c) => c !== "All")];
            setCategories(allCats);
          }
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setError(getErrorMessage(err, "Failed to load blog articles."));
          setLoading(false);
        }
      }
    }
    loadBlogs();
    return () => {
      isMounted = false;
    };
  }, [selectedCategory]);

  const handleOpenArticle = async (slugOrPost) => {
    const slug = typeof slugOrPost === "string" ? slugOrPost : slugOrPost?.slug;
    if (!slug) {
      if (typeof slugOrPost === "object") setSelectedArticle(slugOrPost);
      return;
    }

    setLoadingArticle(true);
    setArticleError(null);
    try {
      const fullPost = await contentService.getBlogBySlug(slug);
      setSelectedArticle(normalizePost(fullPost));
      setLoadingArticle(false);
    } catch (err) {
      if (typeof slugOrPost === "object" && slugOrPost.content) {
        setSelectedArticle(slugOrPost);
      } else {
        setArticleError(getErrorMessage(err, "Failed to load article detail."));
      }
      setLoadingArticle(false);
    }
  };

  useEffect(() => {
    if (routeSlug) {
      handleOpenArticle(routeSlug);
    }
  }, [routeSlug]);

  const filteredPosts = posts.filter((post) => {
    const matchesQuery =
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesQuery;
  });

  const featuredArticle = posts.find((b) => b.featured) || posts[0];

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setNewsletterError(null);
    if (!newsletterEmail.trim()) return;

    setNewsletterLoading(true);
    try {
      await contentService.subscribeNewsletter(newsletterEmail.trim());
      setNewsletterLoading(false);
      setSubscribed(true);
    } catch (err) {
      setNewsletterLoading(false);
      const msg = getErrorMessage(err, "Failed to subscribe to newsletter. Please try again.");
      setNewsletterError(msg);
    }
  };

  return (
    <div className="bg-[#FFFFFF] min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
      {/* Shared Common Navbar */}
      <Navbar searchPlaceholder="Search FillCarts blog articles & insights..." />

      {/* 1. HERO SECTION */}
      <section className="bg-white border-b border-slate-100 py-10 px-4 sm:px-6 relative">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-center sm:text-left">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#F59E0B] bg-amber-50 px-3.5 py-1.5 rounded-full border border-amber-200/80 mb-2">
              <BookOpen size={13} /> FillCarts Insights & Tech
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#111925] leading-tight mb-2">
              Stories from the <span className="text-[#111925]">Neighbourhood</span>
            </h1>
            <p className="text-xs md:text-sm text-slate-600 font-medium max-w-xl leading-relaxed">
              Explore how we digitize local kiranas, optimize geospatial dispatch algorithms, and support rider welfare across India.
            </p>
          </div>

          {/* Search Bar */}
          <div className="relative w-full sm:w-80 shrink-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search articles, topics or authors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#FFFFFF] border border-slate-200 text-xs font-semibold rounded-full pl-9 pr-4 py-2.5 w-full focus:outline-none focus:border-[#FEC201]"
            />
          </div>
        </div>
      </section>

      {/* MAIN BODY */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12 flex-1 w-full text-left">

        {/* LOADING & ERROR STATES */}
        {loading && (
          <div className="bg-white border border-[#ECEEF2] rounded-3xl p-12 text-center max-w-md mx-auto shadow-xs space-y-3">
            <BookOpen size={36} className="text-[#FEC201] mx-auto animate-pulse" />
            <h3 className="text-base font-extrabold text-[#111925]">Loading blog articles...</h3>
            <p className="text-xs text-slate-500 font-medium">Fetching recent stories and technical insights.</p>
          </div>
        )}

        {error && !loading && (
          <div className="bg-white border border-red-200 rounded-3xl p-8 text-center max-w-md mx-auto shadow-xs space-y-3">
            <p className="text-xs font-bold text-red-600">{error}</p>
            <button
              onClick={() => setSelectedCategory("All")}
              className="bg-[#FEC201] text-[#111925] font-extrabold text-xs px-5 py-2.5 rounded-full shadow-sm cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* FEATURED HERO ARTICLE */}
        {!loading && !error && featuredArticle && !searchQuery && selectedCategory === "All" && (
          <section className="bg-white border border-[#ECEEF2] rounded-3xl overflow-hidden shadow-md group hover:border-[#FEC201] transition-all">
            <div className="grid md:grid-cols-12 items-center">
              <div className="md:col-span-7 p-6 sm:p-10 space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    ⭐ FEATURED STORY
                  </span>
                  <span className="text-[10px] font-black uppercase text-[#111925] bg-[#FCF4E3] px-2.5 py-0.5 rounded-full border border-[#ECEEF2]">
                    {featuredArticle.category}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111925] group-hover:text-[#111925] transition-colors leading-snug">
                  {featuredArticle.title}
                </h2>

                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                  {featuredArticle.excerpt}
                </p>

                <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <span className="font-bold text-[#111925]">{featuredArticle.author}</span>
                    <span>•</span>
                    <span>{featuredArticle.date}</span>
                    <span>•</span>
                    <span>{featuredArticle.readTime}</span>
                  </div>

                  <button
                    onClick={() => handleOpenArticle(featuredArticle)}
                    className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-5 py-2.5 rounded-xl text-xs shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Read Article</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {/* Featured Article Image */}
              <div className="md:col-span-5 aspect-4/3 md:aspect-square relative overflow-hidden bg-slate-100">
                <img
                  src={featuredArticle.img}
                  alt={featuredArticle.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
            </div>
          </section>
        )}

        {/* CATEGORY FILTER CHIPS */}
        {!loading && (
          <div className="bg-white border border-[#ECEEF2] rounded-2xl p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-slate-400 uppercase text-[10px] mr-1">Category:</span>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all border cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-[#FEC201] text-[#111925] border-[#FEC201] shadow-xs"
                      : "bg-[#FFFFFF] border-slate-200 text-slate-700 hover:bg-[#FCF4E3] hover:border-[#FEC201]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ARTICLES GRID */}
        {!loading && !error && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-[#111925]">
                Latest Articles {selectedCategory !== "All" && `in ${selectedCategory}`}
              </h3>
              <span className="text-xs font-semibold text-slate-400">Showing {filteredPosts.length} articles</span>
            </div>

            {filteredPosts.length === 0 ? (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-12 text-center max-w-md mx-auto shadow-xs">
                <BookOpen size={36} className="text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-extrabold text-[#111925]">No articles found</h3>
                <p className="text-xs text-slate-500 mb-4 font-medium">Try searching for a different keyword or category.</p>
                <button
                  onClick={() => { setSelectedCategory("All"); setSearchQuery(""); }}
                  className="bg-[#FEC201] text-[#111925] font-extrabold text-xs px-5 py-2.5 rounded-full shadow-sm cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredPosts.map((post) => (
                  <div
                    key={post.id}
                    className="bg-white border border-[#ECEEF2] hover:border-[#FEC201] rounded-3xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between group"
                  >
                    <div>
                      {/* Article Image */}
                      <div className="aspect-16/10 relative overflow-hidden bg-slate-100">
                        <img
                          src={post.img}
                          alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                        <div className="absolute top-3 left-3 bg-[#FCF4E3] border border-[#ECEEF2] text-[#111925] px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shadow-xs">
                          {post.category}
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                          <Calendar size={12} /> {post.date}
                          <span>•</span>
                          <Clock size={12} /> {post.readTime}
                        </div>

                        <h4 className="font-extrabold text-base text-[#111925] group-hover:text-[#111925] transition-colors leading-snug line-clamp-2">
                          {post.title}
                        </h4>

                        <p className="text-xs text-slate-500 font-medium leading-relaxed line-clamp-3">
                          {post.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="p-5 pt-0 border-t border-slate-100 flex items-center justify-between mt-3">
                      <span className="text-xs font-bold text-slate-700 truncate">{post.author}</span>

                      <button
                        onClick={() => handleOpenArticle(post)}
                        className="text-xs font-extrabold text-[#111925] hover:text-[#111925] flex items-center gap-1 group-hover:translate-x-1 transition-transform cursor-pointer"
                      >
                        <span>Read Story</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* NEWSLETTER SUBSCRIPTION CARD */}
        <section className="bg-[#FCF4E3] border-2 border-[#FEC201] rounded-3xl p-6 sm:p-10 shadow-md">
          <div className="max-w-2xl mx-auto text-center space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#111925] bg-white px-3 py-1 rounded-full border border-[#ECEEF2]/80">
              <Sparkles size={13} /> Stay Updated
            </span>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#111925]">
              Subscribe to FillCarts Tech & Local Dispatch Digest
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              Get the latest articles on kirana digitization, geospatial routing algorithms, and fleet welfare directly in your inbox.
            </p>

            {newsletterError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-bold max-w-md mx-auto text-center"
              >
                {newsletterError}
              </div>
            )}

            {subscribed ? (
              <div className="bg-white border border-[#ECEEF2] rounded-2xl p-4 text-xs font-bold text-[#111925] inline-flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#111925]" /> You are subscribed! Check your inbox for upcoming digests.
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row items-center justify-center gap-2 max-w-md mx-auto">
                <input
                  required
                  type="email"
                  placeholder="Enter your email address..."
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (newsletterError) setNewsletterError(null);
                  }}
                  className="bg-white border border-slate-200 text-xs font-semibold rounded-xl px-4 py-3 w-full focus:outline-none focus:border-[#FEC201]"
                />
                <button
                  type="submit"
                  disabled={newsletterLoading}
                  className="w-full sm:w-auto bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold text-xs px-6 py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {newsletterLoading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Subscribing...</span>
                    </>
                  ) : (
                    <>
                      <span>Subscribe</span>
                      <Send size={14} />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>

      </main>

      {/* ARTICLE READER MODAL */}
      {(selectedArticle || loadingArticle) && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#ECEEF2] rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 text-left max-h-[90vh] overflow-y-auto">
            {loadingArticle ? (
              <div className="py-12 text-center space-y-3">
                <Loader2 size={32} className="text-[#FEC201] animate-spin mx-auto" />
                <p className="text-xs font-bold text-slate-600">Loading full article content...</p>
              </div>
            ) : selectedArticle ? (
              <>
                {/* Header */}
                <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[10px] font-black uppercase text-[#111925] bg-[#FCF4E3] px-2.5 py-0.5 rounded-full border border-[#ECEEF2] inline-block mb-2">
                      {selectedArticle.category} • {selectedArticle.readTime}
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111925] leading-tight">
                      {selectedArticle.title}
                    </h2>
                    <div className="flex items-center gap-3 text-xs text-slate-500 font-semibold mt-2">
                      <span>By <strong>{selectedArticle.author}</strong> ({selectedArticle.authorRole})</span>
                      <span>•</span>
                      <span>{selectedArticle.date}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedArticle(null)}
                    className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Article Image */}
                <div className="aspect-16/9 rounded-2xl overflow-hidden bg-slate-100 shadow-xs">
                  <img
                    src={selectedArticle.img}
                    alt={selectedArticle.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Content Body */}
                <div className="prose prose-slate max-w-none text-xs sm:text-sm leading-relaxed space-y-4 font-medium text-slate-700">
                  {selectedArticle.content.split('\n\n').map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>

                {/* Modal Footer */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => {
                      if (navigator.share) {
                        navigator.share({ title: selectedArticle.title, url: window.location.href });
                      } else {
                        alert("Article link copied to clipboard!");
                      }
                    }}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                  >
                    <Share2 size={14} /> Share Story
                  </button>

                  <button
                    onClick={() => setSelectedArticle(null)}
                    className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold text-xs px-6 py-2.5 rounded-xl shadow-md cursor-pointer"
                  >
                    Close Article
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Shared Footer */}
      <Footer />
    </div>
  );
}
