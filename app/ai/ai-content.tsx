'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Brain,
  Send,
  Sparkles,
  MessageSquare,
  FileSearch,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  Target,
  BookOpen,
  Zap,
  Bot,
  User,
  Copy,
  FileText,
  Download,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/hooks/use-toast';
import { NBACriterionCode } from '@/lib/faculty-types';
import { collectVerifiedSARData, type VerifiedSARDataset } from '@/lib/sar/sar-data-collector';
import { validateSARDataset, type SARValidationReport } from '@/lib/sar/sar-validation';
import { buildSAREvidenceIndex, type SAREvidenceIndex } from '@/lib/sar/sar-evidence-index';
import { downloadSARDocx } from '@/lib/sar/sar-document-builder';
import { buildGroundedSARContext } from '@/lib/ai/sar-prompts';
import { generateAIDraftedSARNarrative } from '@/lib/sar-reporting-engine';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const suggestedQuestions = [
  'What are the key compliance gaps right now?',
  'Predict our NBA accreditation readiness score',
  'Draft Criterion 1 SAR summary',
  'How can we improve our C1-C9 readiness?',
  'Summarize Faculty Master and Student Master counts',
];

const CRITERIA_OPTIONS: (NBACriterionCode | 'all')[] = [
  'all',
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
  'C6',
  'C7',
  'C8',
  'C9',
];

export function AIContent() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [snapshot, setSnapshot] = useState<VerifiedSARDataset | null>(null);
  const [validation, setValidation] = useState<SARValidationReport | null>(null);
  const [evidenceIndex, setEvidenceIndex] = useState<SAREvidenceIndex | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(true);
  const [aiProviderLabel, setAiProviderLabel] = useState<string>('Grounded Engine');
  const [isLiveLLM, setIsLiveLLM] = useState<boolean>(false);
  const [missingWarnings, setMissingWarnings] = useState<string[]>([]);
  const [isDrafting, setIsDrafting] = useState<boolean>(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content:
        'Hello! I am your NBA Accreditation Copilot grounded strictly in your institution’s live C1–C9 scores, Criterion Approvals, Central Masters, and Unified Evidence Repository. Ask about compliance gaps, readiness predictions, or draft SAR sections below.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // SAR Drafting Studio State
  const [draftSection, setDraftSection] = useState<NBACriterionCode | 'all'>('all');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [draftOutput, setDraftOutput] = useState('');
  const [draftWords, setDraftWords] = useState(0);

  const loadSnapshot = useCallback(async () => {
    setLoadingSnapshot(true);
    try {
      const verified = await collectVerifiedSARData({
        collegeId: profile?.college_id || undefined,
      });
      const val = validateSARDataset(verified);
      const evIdx = buildSAREvidenceIndex(verified);
      setSnapshot(verified);
      setValidation(val);
      setEvidenceIndex(evIdx);

      const initialDraft = generateAIDraftedSARNarrative(verified, draftSection, draftPrompt);
      setDraftOutput(initialDraft.markdown);
      setDraftWords(initialDraft.wordCount);
    } finally {
      setLoadingSnapshot(false);
    }
  }, [profile?.college_id, draftSection, draftPrompt]);

  useEffect(() => {
    loadSnapshot();
  }, [profile?.college_id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };
    const questionText = input;
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    try {
      const verified =
        snapshot || (await collectVerifiedSARData({ collegeId: profile?.college_id || undefined }));
      const val = validation || validateSARDataset(verified);
      const evIdx = evidenceIndex || buildSAREvidenceIndex(verified);
      if (!snapshot) {
        setSnapshot(verified);
        setValidation(val);
        setEvidenceIndex(evIdx);
      }

      const ctx = buildGroundedSARContext(verified, val, evIdx);
      const res = await fetch('/api/ai/readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: questionText, context: ctx }),
      });

      if (!res.ok) {
        throw new Error(`Readiness API returned ${res.status}`);
      }
      const data = await res.json();
      setIsLiveLLM(Boolean(data.isLiveLLM));
      setAiProviderLabel(data.provider || 'deterministic_grounded_engine');

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.answer,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (err: any) {
      toast({
        title: 'AI Service Error',
        description: err?.message || 'Unable to query server readiness analysis API.',
        variant: 'destructive',
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleGenerateDraft = async () => {
    setIsDrafting(true);
    try {
      const verified =
        snapshot || (await collectVerifiedSARData({ collegeId: profile?.college_id || undefined }));
      const val = validation || validateSARDataset(verified);
      const evIdx = evidenceIndex || buildSAREvidenceIndex(verified);
      const ctx = buildGroundedSARContext(verified, val, evIdx);

      const res = await fetch('/api/ai/sar-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetCriterion: draftSection,
          userInstruction: draftPrompt,
          context: ctx,
        }),
      });

      if (!res.ok) {
        throw new Error(`SAR Draft API returned ${res.status}`);
      }
      const result = await res.json();
      setDraftOutput(result.markdown);
      setDraftWords(result.wordCount);
      setIsLiveLLM(Boolean(result.isLiveLLM));
      setAiProviderLabel(result.provider || 'deterministic_grounded_engine');
      setMissingWarnings(result.missingDataWarnings || []);
      toast({
        title: `SAR Draft Generated (${result.isLiveLLM ? 'Live LLM' : 'Grounded Engine'})`,
        description: `Synthesized ${result.wordCount} words grounded strictly in verified ${verified.academicYear} records.`,
      });
    } catch (err: any) {
      toast({
        title: 'Draft Request Failed',
        description: err?.message || 'Unable to call server SAR drafting endpoint.',
        variant: 'destructive',
      });
    } finally {
      setIsDrafting(false);
    }
  };

  const handleCopyDraft = () => {
    if (!draftOutput) return;
    navigator.clipboard?.writeText(draftOutput);
    toast({ title: 'Copied to Clipboard', description: 'Draft SAR narrative copied.' });
  };

  const handleExportWordFromDraft = async () => {
    if (!snapshot) return;
    const val = validation || validateSARDataset(snapshot);
    const evIdx = evidenceIndex || buildSAREvidenceIndex(snapshot);
    downloadSARDocx(snapshot, val, evIdx, draftOutput);
    toast({ title: 'SAR DOCX Downloaded', description: `Exported ${draftSection} SAR draft as .docx.` });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI-Assisted SAR Drafting &amp; Compliance Copilot</h1>
          <p className="text-muted-foreground">
            Real-time NBA GAPC V4.0 gap diagnostics and automated SAR narrative synthesis grounded in live institutional records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadSnapshot} disabled={loadingSnapshot}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loadingSnapshot ? 'animate-spin' : ''}`} />
            Refresh Live Snapshot
          </Button>
          <Badge variant="outline" className="gap-1.5 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            {snapshot ? `${snapshot.aggregate.totalEarned}/1000 • ${snapshot.overallReadinessPercent}% Ready` : 'Loading...'}
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="drafting">
        <TabsList>
          <TabsTrigger value="drafting">
            <BookOpen className="mr-2 h-4 w-4" />
            AI SAR Drafting Studio
          </TabsTrigger>
          <TabsTrigger value="recommendations">
            <Lightbulb className="mr-2 h-4 w-4" />
            Live Compliance Gaps
            <Badge className="ml-2" variant="secondary">
              {snapshot?.actionableGaps.length ?? 0}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="chat">
            <MessageSquare className="mr-2 h-4 w-4" />
            Copilot Q&amp;A
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: SAR DRAFTING STUDIO */}
        <TabsContent value="drafting" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-5 w-5 text-primary" />
                Draft NBA SAR Sections From Verified Records
              </CardTitle>
              <CardDescription>
                Select any criterion (C1–C9) or full SAR bundle. Narratives cite only observed scores, Faculty/Student/Course Master counts, and verification blockers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Target Criterion</label>
                  <select
                    value={draftSection}
                    onChange={(e) => setDraftSection(e.target.value as NBACriterionCode | 'all')}
                    className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                  >
                    {CRITERIA_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'all' ? 'All Criteria (C1–C9 Full SAR)' : `${opt} Narrative Section`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Focus Instructions (Optional)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      value={draftPrompt}
                      onChange={(e) => setDraftPrompt(e.target.value)}
                      placeholder="e.g., Emphasize VTU 2022 Scheme CO attainment closure and placement trajectory"
                    />
                    <Button onClick={handleGenerateDraft} disabled={!snapshot || isDrafting}>
                      <Sparkles className="mr-2 h-4 w-4" />
                      {isDrafting ? 'Drafting...' : 'Draft via API'}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <span>Draft Preview ({draftWords} words)</span>
                    <Badge variant="outline" className="text-[11px]">
                      {isLiveLLM ? `Live LLM (${aiProviderLabel})` : `Server Grounded Engine (${aiProviderLabel})`}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopyDraft}>
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copy Markdown
                    </Button>
                    <Button size="sm" onClick={handleExportWordFromDraft} disabled={!snapshot}>
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      Export SAR (.docx)
                    </Button>
                  </div>
                </div>
                {missingWarnings.length > 0 && (
                  <div className="p-2.5 rounded border border-amber-300 bg-amber-50/70 text-amber-900 text-xs space-y-0.5">
                    <div className="font-semibold">Missing Evidence Flags ({missingWarnings.length}):</div>
                    {missingWarnings.slice(0, 4).map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}
                <Textarea
                  rows={16}
                  value={draftOutput}
                  onChange={(e) => setDraftOutput(e.target.value)}
                  className="font-mono text-xs leading-relaxed"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: LIVE COMPLIANCE GAPS */}
        <TabsContent value="recommendations" className="mt-4">
          <div className="grid gap-4">
            {!snapshot || snapshot.actionableGaps.length === 0 ? (
              <Card>
                <CardContent className="pt-6 flex items-center gap-3 text-sm text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  No compliance gaps flagged for the active academic cycle.
                </CardContent>
              </Card>
            ) : (
              snapshot.actionableGaps.map((rec) => (
                <Card key={rec.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                          rec.severity === 'critical'
                            ? 'bg-destructive/10 text-destructive'
                            : rec.severity === 'warning'
                            ? 'bg-amber-500/10 text-amber-600'
                            : 'bg-primary/10 text-primary'
                        )}
                      >
                        {rec.severity === 'info' ? (
                          <Lightbulb className="h-5 w-5" />
                        ) : (
                          <AlertTriangle className="h-5 w-5" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold">{rec.title}</h3>
                          <Badge variant="outline">{rec.criterion}</Badge>
                          <Badge variant={rec.severity === 'critical' ? 'destructive' : 'secondary'}>
                            {rec.severity}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{rec.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">{rec.recommendedAction}</p>
                        <div className="flex items-center gap-2 mt-3">
                          <Link href={rec.routeHref}>
                            <Button size="sm">
                              <Zap className="mr-2 h-3 w-3" />
                              Resolve in {rec.criterion}
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* TAB 3: LIVE COPILOT CHAT */}
        <TabsContent value="chat" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2 flex flex-col h-[580px]">
              <CardHeader className="border-b py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                    <Bot className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base">NBA Accreditation Copilot</CardTitle>
                    <CardDescription className="text-xs">
                      Live Snapshot Connected ({snapshot?.academicYear || '2025-26'})
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={cn(
                        'flex gap-3',
                        message.role === 'user' ? 'justify-end' : 'justify-start'
                      )}
                    >
                      {message.role === 'assistant' && (
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            <Brain className="h-4 w-4" />
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div
                        className={cn(
                          'max-w-[82%] rounded-lg px-4 py-3 text-sm',
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted'
                        )}
                      >
                        <div className="whitespace-pre-wrap">{message.content}</div>
                        <p className="text-[10px] opacity-60 mt-2">
                          {message.timestamp.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      {message.role === 'user' && (
                        <Avatar className="h-8 w-8">
                          <AvatarFallback>
                            <User className="h-4 w-4" />
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                  ))}
                  {isTyping && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Bot className="h-4 w-4 animate-pulse" /> Synthesizing from live institutional data...
                    </div>
                  )}
                </div>
              </ScrollArea>

              <div className="p-4 border-t">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Ask about compliance gaps, Criterion scores, or SAR section drafts..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <Button type="submit" disabled={!input.trim() || isTyping}>
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileSearch className="h-4 w-4" />
                    Suggested Queries
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {suggestedQuestions.map((q) => (
                    <Button
                      key={q}
                      variant="ghost"
                      className="w-full justify-start text-left h-auto py-2 px-3 text-xs"
                      onClick={() => setInput(q)}
                    >
                      {q}
                    </Button>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Target className="h-4 w-4" />
                    Readiness Telemetry
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Composite Score</span>
                    <span className="font-semibold">{snapshot?.aggregate.totalEarned ?? 0} / 1000</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Criteria Approved</span>
                    <span className="font-semibold">{snapshot?.approvedCriteriaCount ?? 0} / 9</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Verified Evidence</span>
                    <span className="font-semibold">
                      {snapshot?.centralOverview.verifiedEvidenceCount ?? 0} /{' '}
                      {snapshot?.centralOverview.evidenceCount ?? 0}
                    </span>
                  </div>
                  <Link href="/audit" className="block pt-2">
                    <Button variant="outline" size="sm" className="w-full text-xs">
                      Open Compliance Readiness Dashboard
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
