/**
 * Knowledge Base Page — browse articles, search, and view details.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Search, BookOpen, Plus, Clock, ThumbsUp, ThumbsDown } from 'lucide-react';

interface KBArticle {
  id: string;
  title: string;
  slug: string;
  content: string;
  summary: string | null;
  tags: string[];
  status: string;
  author: { id: string; name: string };
  aiGenerated: boolean;
  viewCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  createdAt: string;
  category?: { id: string; name: string };
}

interface KBCategory {
  id: string;
  name: string;
  slug: string;
}

export function KbPage() {
  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [categories, setCategories] = useState<KBCategory[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewingArticle, setViewingArticle] = useState<KBArticle | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      api.get('/api/v1/kb/articles').then((res: any) => setArticles(res.data || res)),
      api.get('/api/v1/kb/categories').then((res: any) => setCategories(res.data || res)),
    ]).catch((err: any) => setError(err.message)).finally(() => setLoading(false));
  }, [searchQuery, selectedCategory]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // Search is applied client-side via re-fetch with query param
    void api
      .get(`/api/v1/kb/articles?q=${encodeURIComponent(searchQuery)}`)
      .then((res: any) => setArticles(res.data || res))
      .catch((err: any) => setError(err.message));
  };

  const handleFeedback = async (articleId: string, helpful: boolean) => {
    try {
      await api.post(`/api/v1/kb/articles/${articleId}/feedback`, { helpful });
      // Refresh articles
      void api
        .get('/api/v1/kb/articles')
        .then((res: any) => setArticles(res.data || res));
    } catch (err: any) {
      setError(err.message || 'Failed to submit feedback');
    }
  };

  const filteredArticles = articles.filter(
    (a) =>
      (!searchQuery ||
        a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.content.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (!selectedCategory || a.category?.id === selectedCategory),
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Knowledge Base</h1>
          <p className="text-sm text-gray-500">
            Find answers and solutions to common IT issues
          </p>
        </div>
        {!user?.roles?.includes('requester') && (
          <Button onClick={() => navigate('/dashboard')} variant="outline">
            <BookOpen className="mr-2 h-4 w-5" />
            Browse Articles
          </Button>
        )}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Search + filters */}
      <div className="flex flex-col lg:flex-row gap-4">
        <form onSubmit={handleSearch} className="flex w-full lg:w-auto">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search articles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </form>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setSelectedCategory('')}>
            All Categories
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.id}
              variant="outline"
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                'flex items-center gap-2',
                selectedCategory === cat.id
                  ? 'bg-blue-50 text-blue-600 border-blue-200'
                  : '',
              )}
            >
              {cat.name}
            </Button>
          ))}
        </div>
      </div>

      {/* Articles grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredArticles.length === 0 ? (
          <div className="col-span-3 text-center py-12">
            <p className="text-gray-500">No articles found</p>
          </div>
        ) : (
          filteredArticles.map((article) => (
            <Card key={article.id} className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base font-semibold">
                      {article.title}
                    </CardTitle>
                    <div className="flex gap-1 mt-1">
                      {article.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  {article.aiGenerated && (
                    <Badge variant="secondary" className="text-xs" title="AI-generated">
                      AI
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {article.summary || article.content.slice(0, 100)}...
                </p>
              </CardHeader>
            </Card>
          ))
        )}
      </div>

      <div className="text-xs text-gray-400 text-center">
        Showing {filteredArticles.length} of {articles.length} articles
      </div>
    </div>
  );
}

// Helper used inline for conditional badge styling
function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}