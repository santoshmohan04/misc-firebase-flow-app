'use client';

import { useState, useMemo } from 'react';
import { Search, Loader2, FileText, CheckSquare, MessageSquare, Sparkles, Filter, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { parseSearchQuery, type ParseSearchOutput } from '@/ai/flows/parse-search-query-flow';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type SearchResult = {
  id: string;
  type: 'note' | 'todo' | 'conversation';
  title: string;
  content: string;
  date: any;
  priority?: string;
};

export default function SearchPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [filters, setFilters] = useState<ParseSearchOutput | null>(null);

  // Fetch all relevant collections
  const notesRef = useMemoFirebase(
    () => (user ? collection(firestore, `users/${user.uid}/notes`) : null),
    [user, firestore]
  );
  const todosRef = useMemoFirebase(
    () => (user ? collection(firestore, `users/${user.uid}/todos`) : null),
    [user, firestore]
  );
  const conversationsRef = useMemoFirebase(
    () => (user ? collection(firestore, `users/${user.uid}/conversations`) : null),
    [user, firestore]
  );

  const { data: notes, isLoading: isLoadingNotes } = useCollection<any>(notesRef);
  const { data: todos, isLoading: isLoadingTodos } = useCollection<any>(todosRef);
  const { data: conversations, isLoading: isLoadingConversations } = useCollection<any>(conversationsRef);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    setIsParsing(true);
    try {
      const result = await parseSearchQuery({ searchQuery });
      setFilters(result);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Search Error',
        description: 'Failed to parse your search query.',
      });
    } finally {
      setIsParsing(false);
    }
  };

  const filteredResults = useMemo(() => {
    if (!filters) return [];

    let results: SearchResult[] = [];

    // Map data to a common format
    const allNotes: SearchResult[] = (notes || []).map(n => ({
      id: n.id,
      type: 'note',
      title: n.title,
      content: n.content,
      date: n.createdAt,
    }));

    const allTodos: SearchResult[] = (todos || []).map(t => ({
      id: t.id,
      type: 'todo',
      title: t.task,
      content: t.task,
      date: t.createdAt,
      // Note: we don't have a formal priority field in the Todo entity yet, 
      // but the AI could extract it. For now, we simulate filter matching.
    }));

    const allConvos: SearchResult[] = (conversations || []).map(c => ({
      id: c.id,
      type: 'conversation',
      title: c.title,
      content: c.contextSummary || '',
      date: c.createdAt,
    }));

    // Combine based on entityType
    if (filters.entityType === 'all') {
      results = [...allNotes, ...allTodos, ...allConvos];
    } else if (filters.entityType === 'note') {
      results = allNotes;
    } else if (filters.entityType === 'todo') {
      results = allTodos;
    } else if (filters.entityType === 'conversation') {
      results = allConvos;
    }

    // Filter by keywords
    if (filters.keywords.length > 0) {
      results = results.filter(res => 
        filters.keywords.some(kw => 
          res.title.toLowerCase().includes(kw.toLowerCase()) || 
          res.content.toLowerCase().includes(kw.toLowerCase())
        )
      );
    }

    return results.sort((a, b) => {
      const dateA = a.date?.seconds || 0;
      const dateB = b.date?.seconds || 0;
      return dateB - dateA;
    });
  }, [filters, notes, todos, conversations]);

  const clearFilters = () => {
    setFilters(null);
    setSearchQuery('');
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'note': return <FileText className="h-4 w-4" />;
      case 'todo': return <CheckSquare className="h-4 w-4" />;
      case 'conversation': return <MessageSquare className="h-4 w-4" />;
      default: return null;
    }
  };

  return (
    <div className="flex-1 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl">AI Global Search</h1>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search e.g., 'find my high priority notes about marketing'..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="pl-10"
              disabled={isParsing}
            />
          </div>
          <Button onClick={handleSearch} disabled={isParsing || !searchQuery.trim()}>
            {isParsing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            AI Parse
          </Button>
          {filters && (
            <Button variant="ghost" onClick={clearFilters}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {filters && (
          <Card className="bg-muted/30">
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1">
                  <Filter className="h-3 w-3" />
                  Type: {filters.entityType}
                </Badge>
                {filters.priority && (
                  <Badge className="bg-orange-500 text-white">
                    Priority: {filters.priority}
                  </Badge>
                )}
                {filters.keywords.map(kw => (
                  <Badge key={kw} variant="secondary">Keyword: {kw}</Badge>
                ))}
                {filters.tags.map(tag => (
                  <Badge key={tag} variant="secondary">Tag: {tag}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <ScrollArea className="h-[calc(100vh-350px)]">
        <div className="grid gap-4">
          {!filters && !isParsing && (
            <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
              <Search className="h-12 w-12 opacity-20" />
              <p className="mt-4">Enter a natural language query to start searching.</p>
              <p className="text-sm italic">"Show me my notes from last week about the meeting"</p>
            </div>
          )}
          
          {isParsing && (
            <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-4">AI is parsing your search intent...</p>
            </div>
          )}

          {filters && filteredResults.length === 0 && !isParsing && (
            <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
              <p>No matches found for those filters.</p>
            </div>
          )}

          {filters && filteredResults.map((result) => (
            <Card key={result.id} className="hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="rounded-md bg-primary/10 p-1.5 text-primary">
                      {getTypeIcon(result.type)}
                    </div>
                    <CardTitle className="text-base">{result.title}</CardTitle>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {result.type}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {result.content}
                </p>
                {result.date && (
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    {new Date(result.date.seconds * 1000).toLocaleDateString()}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
