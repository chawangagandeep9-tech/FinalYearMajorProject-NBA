'use client';

import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  TrendingUp,
  Target,
  BookOpen,
  Zap,
  HelpCircle,
  Bot,
  User,
  RefreshCw,
  Copy,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  actions?: {
    type: 'suggestion' | 'gap' | 'recommendation';
    data: Record<string, unknown>;
  }[];
}

interface Recommendation {
  id: string;
  type: 'critical' | 'warning' | 'info';
  title: string;
  description: string;
  criterion: string;
  action: string;
}

const aiRecommendations: Recommendation[] = [
  {
    id: '1',
    type: 'critical',
    title: 'Low CO Attainment in Data Structures',
    description: 'CO4 (Design efficient algorithms) has attainment of only 63%, which is below the target of 75%.',
    criterion: 'C3',
    action: 'Focus on practical lab sessions and algorithm design workshops',
  },
  {
    id: '2',
    type: 'warning',
    title: 'Missing Evidence for Criterion 3.2',
    description: 'Teaching learning process evidence is incomplete. Missing: 5 lab manuals, 3 course files.',
    criterion: 'C3',
    action: 'Upload missing documents before the review deadline',
  },
  {
    id: '3',
    type: 'info',
    title: 'Faculty API Score Update Required',
    description: '12 faculty members have API scores pending for 2023-24. Average API needs to be updated.',
    criterion: 'C5',
    action: 'Send reminders to faculty for API score submission',
  },
  {
    id: '4',
    type: 'warning',
    title: 'Placement Data Gap',
    description: 'Placement data for 5 companies is incomplete. Missing: offer letters and joining dates.',
    criterion: 'C4',
    action: 'Coordinate with TPO for complete placement records',
  },
];

const quickActions = [
  { icon: FileSearch, label: 'Find Missing Evidence', description: 'Scan for incomplete evidence' },
  { icon: Lightbulb, label: 'Generate Recommendations', description: 'AI-powered insights' },
  { icon: AlertTriangle, label: 'Gap Analysis', description: 'Identify accreditation gaps' },
  { icon: Target, label: 'Predict Readiness', description: 'Forecast accreditation score' },
  { icon: BookOpen, label: 'Generate Report', description: 'AI-assisted SAR writing' },
  { icon: Zap, label: 'Quick Actions', description: 'One-click improvements' },
];

const suggestedQuestions = [
  'What are the key gaps in Criterion 3?',
  'How can I improve PO attainment?',
  'Generate summary for SAR report',
  'What evidence is missing for accreditation?',
  'Analyze faculty publication trends',
  'Suggest improvements for CO4 attainment',
];

export function AIContent() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello! I am your NBA Accreditation AI Assistant. I can help you with evidence tracking, gap analysis, SAR generation, and provide recommendations for improving your accreditation readiness. How can I assist you today?',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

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

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Simulate AI response
    setTimeout(() => {
      const aiResponse = generateAIResponse(input);
      setMessages((prev) => [...prev, aiResponse]);
      setIsTyping(false);
    }, 1500);
  };

  const generateAIResponse = (question: string): Message => {
    let response = '';

    if (question.toLowerCase().includes('gap') || question.toLowerCase().includes('missing')) {
      response = `Based on my analysis of your accreditation data, here are the key gaps I've identified:

**Critical Gaps:**
1. **Criterion 3.2** - Teaching Learning Process: 5 documents missing including lab manuals and course files
2. **Criterion 4.3** - Success Rate: Placement data incomplete for 5 companies

**Moderate Gaps:**
1. **Criterion 2.2** - PSO mapping: 3 subjects need PSO correlation updates
2. **Criterion 5.3** - API Scores: 12 faculty members need API score updates

I recommend prioritizing the critical gaps first. Would you like me to generate a detailed action plan for any specific criterion?`;
    } else if (question.toLowerCase().includes('improve') || question.toLowerCase().includes('attainment')) {
      response = `Here are my recommendations for improving attainment:

**Short-term Actions (1-2 weeks):**
1. Conduct remedial classes for students below 50% in CO4
2. Organize peer learning sessions for algorithm design
3. Update assignment rubrics to align with CO targets

**Medium-term Actions (1-2 months):**
1. Redesign lab experiments with more real-world applications
2. Implement formative assessment checkpoints
3. Create video tutorials for complex topics

**Expected Impact:**
- CO attainment improvement: 8-12%
- Overall PO3 improvement: 5-8%

Would you like me to create a detailed implementation timeline?`;
    } else if (question.toLowerCase().includes('sar') || question.toLowerCase().includes('report')) {
      response = `I can help you generate SAR content. Here's a sample introduction for Criterion 1:

---

**Criterion 1: Vision, Mission and Program Educational Objectives**

The department has clearly articulated Vision and Mission statements that align with the institutional objectives and cater to the needs of stakeholders. The Program Educational Objectives (PEOs) are developed through a consultative process involving faculty, industry experts, alumni, and employers.

The Vision statement reflects the department's aspiration to become a center of excellence in technical education, while the Mission outlines the approach to achieve quality education, research, and industry collaboration.

---

Would you like me to continue with specific sections or generate content for other criteria?`;
    } else {
      response = `I've analyzed your query. Here's what I found:

Based on your current accreditation data:
- Overall readiness score: **72.5%**
- Criteria completed: **4 out of 7**
- Pending evidence: **28 documents**
- Average PO attainment: **71.2%**

**Top 3 Priority Actions:**
1. Upload missing lab manuals (5 documents)
2. Update faculty API scores (12 pending)
3. Complete CO-PO mapping for 3 subjects

Would you like me to elaborate on any of these findings or provide specific recommendations?`;
    }

    return {
      id: Date.now().toString(),
      role: 'assistant',
      content: response,
      timestamp: new Date(),
    };
  };

  const handleQuickAction = (label: string) => {
    setInput(`Help me with: ${label}`);
  };

  const handleSuggestedQuestion = (question: string) => {
    setInput(question);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Assistant</h1>
          <p className="text-muted-foreground">
            Intelligent assistance for NBA accreditation tasks
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            GPT-4 Powered
          </Badge>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">AI Recommendations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-warning" />
              <div className="text-3xl font-bold">{aiRecommendations.length}</div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Critical Issues</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <div className="text-3xl font-bold text-destructive">
                {aiRecommendations.filter(r => r.type === 'critical').length}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Warnings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              <div className="text-3xl font-bold text-warning">
                {aiRecommendations.filter(r => r.type === 'warning').length}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">AI Confidence</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-success" />
              <div className="text-3xl font-bold text-success">92%</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="chat">
        <TabsList>
          <TabsTrigger value="chat">
            <MessageSquare className="mr-2 h-4 w-4" />
            AI Chat
          </TabsTrigger>
          <TabsTrigger value="recommendations">
            <Lightbulb className="mr-2 h-4 w-4" />
            Recommendations
          </TabsTrigger>
          <TabsTrigger value="actions">
            <Zap className="mr-2 h-4 w-4" />
            Quick Actions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="chat" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-4">
            {/* Chat Area */}
            <Card className="lg:col-span-3">
              <CardHeader className="pb-0">
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5" />
                  NBA AI Assistant
                </CardTitle>
                <CardDescription>
                  Ask questions about accreditation, gap analysis, or get recommendations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col h-[500px]">
                  {/* Messages */}
                  <ScrollArea className="flex-1 pr-4" ref={scrollRef}>
                    <div className="space-y-4 py-4">
                      {messages.map((message) => (
                        <div
                          key={message.id}
                          className={cn(
                            'flex gap-3',
                            message.role === 'user' ? 'flex-row-reverse' : ''
                          )}
                        >
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarFallback
                              className={cn(
                                message.role === 'assistant'
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted'
                              )}
                            >
                              {message.role === 'assistant' ? (
                                <Bot className="h-4 w-4" />
                              ) : (
                                <User className="h-4 w-4" />
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div
                            className={cn(
                              'max-w-[80%] rounded-lg p-3',
                              message.role === 'assistant'
                                ? 'bg-muted'
                                : 'bg-primary text-primary-foreground'
                            )}
                          >
                            <p className="text-sm whitespace-pre-line">{message.content}</p>
                            <p className="text-xs opacity-60 mt-1">
                              {message.timestamp.toLocaleTimeString()}
                            </p>
                            {message.role === 'assistant' && (
                              <div className="flex gap-2 mt-2">
                                <Button variant="ghost" size="icon" className="h-6 w-6">
                                  <Copy className="h-3 w-3" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-6 w-6">
                                  <ThumbsUp className="h-3 w-3" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-6 w-6">
                                  <ThumbsDown className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      {isTyping && (
                        <div className="flex gap-3">
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarFallback className="bg-primary text-primary-foreground">
                              <Bot className="h-4 w-4" />
                            </AvatarFallback>
                          </Avatar>
                          <div className="bg-muted rounded-lg p-3">
                            <div className="flex gap-1">
                              <span className="animate-bounce">.</span>
                              <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>.</span>
                              <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>.</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>

                  {/* Input */}
                  <div className="flex gap-2 pt-4 border-t">
                    <Input
                      placeholder="Ask about accreditation, gaps, or get recommendations..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                      className="flex-1"
                    />
                    <Button onClick={handleSend} disabled={isTyping}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Suggested Questions */}
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Suggested Questions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {suggestedQuestions.map((question, i) => (
                    <Button
                      key={i}
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start text-left h-auto py-2"
                      onClick={() => handleSuggestedQuestion(question)}
                    >
                      <HelpCircle className="mr-2 h-3 w-3 shrink-0" />
                      <span className="text-xs">{question}</span>
                    </Button>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">AI Capabilities</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      Evidence gap detection
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      Attainment prediction
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      SAR content generation
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      Recommendation engine
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3 w-3 text-success" />
                      Intelligent search (RAG)
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="recommendations" className="mt-4">
          <div className="grid gap-4">
            {aiRecommendations.map((rec) => (
              <Card key={rec.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                        rec.type === 'critical'
                          ? 'bg-destructive/10 text-destructive'
                          : rec.type === 'warning'
                          ? 'bg-warning/10 text-warning'
                          : 'bg-primary/10 text-primary'
                      )}
                    >
                      {rec.type === 'critical' && <AlertTriangle className="h-5 w-5" />}
                      {rec.type === 'warning' && <AlertTriangle className="h-5 w-5" />}
                      {rec.type === 'info' && <Lightbulb className="h-5 w-5" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{rec.title}</h3>
                        <Badge variant="outline">{rec.criterion}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {rec.description}
                      </p>
                      <div className="flex items-center gap-2 mt-3">
                        <Button size="sm">
                          <Zap className="mr-2 h-3 w-3" />
                          {rec.action}
                        </Button>
                        <Button variant="outline" size="sm">
                          Learn More
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="actions" className="mt-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action, i) => (
              <Card
                key={i}
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => handleQuickAction(action.label)}
              >
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                      <action.icon className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{action.label}</p>
                      <p className="text-sm text-muted-foreground">
                        {action.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
