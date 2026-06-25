import { useParams, Link } from "wouter";
import { useGetProject, getGetProjectQueryKey, useClaimProject, useUnclaimProject, useListMessages, getListMessagesQueryKey, useCreateMessage } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useState, useRef, useEffect } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Send } from "lucide-react";

export function WorkerProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const { data: project, isLoading } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  
  const claimMutation = useClaimProject();
  const unclaimMutation = useUnclaimProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [emblaRef] = useEmblaCarousel();

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><div className="animate-pulse w-8 h-8 bg-primary"></div></div>;
  }

  if (!project) return <div>Project not found</div>;

  const handleClaim = () => {
    claimMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project claimed successfully!" });
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
      }
    });
  };

  const handleUnclaim = () => {
    if (confirm("Are you sure you want to drop this project?")) {
      unclaimMutation.mutate({ id: projectId }, {
        onSuccess: () => {
          toast({ title: "Project returned to available pool." });
          queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        }
      });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <header className="px-8 py-4 border-b border-border flex justify-between items-center sticky top-0 bg-background/80 backdrop-blur z-10">
        <Button asChild variant="ghost" size="sm" className="gap-2" data-testid="button-back">
          <Link href="/dashboard"><ArrowLeft className="w-4 h-4" /> Back to Dashboard</Link>
        </Button>
        <div className="flex items-center gap-4">
          <Badge className="font-mono uppercase">{project.status}</Badge>
          <Badge variant="outline" className="font-mono">${project.price}</Badge>
          {project.status === 'claimed' && (
            <Button variant="ghost" size="sm" onClick={handleUnclaim} disabled={unclaimMutation.isPending} className="text-destructive hover:text-destructive text-xs" data-testid="button-unclaim">
              Drop Project
            </Button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 space-y-10">
          <div>
            <h1 className="text-4xl font-bold mb-4">{project.title}</h1>
            <p className="text-xl text-muted-foreground mb-6">{project.description}</p>
            
            {project.coverImage && (
              <div className="w-full aspect-video bg-card border border-border rounded-lg overflow-hidden mb-8">
                <img src={project.coverImage} alt="Cover" className="w-full h-full object-cover" />
              </div>
            )}

            {project.referenceImages && project.referenceImages.length > 0 && (
              <div className="mb-8">
                <h3 className="text-lg font-bold font-mono mb-4 border-b border-border pb-2 uppercase tracking-tight">Reference Images</h3>
                <div className="overflow-hidden" ref={emblaRef}>
                  <div className="flex gap-4">
                    {project.referenceImages.map((img, i) => (
                      <div key={i} className="flex-[0_0_80%] min-w-0 sm:flex-[0_0_50%] aspect-[4/3] bg-card border border-border rounded overflow-hidden">
                        <img src={img} alt={`Ref ${i}`} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-8">
            <section>
              <h3 className="text-lg font-bold font-mono mb-4 border-b border-border pb-2 uppercase tracking-tight">Instructions</h3>
              <div className="prose prose-invert max-w-none text-muted-foreground whitespace-pre-wrap">{project.instructions || "None provided."}</div>
            </section>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <section>
                <h3 className="text-lg font-bold font-mono mb-4 border-b border-border pb-2 uppercase tracking-tight">Size Requirements</h3>
                <div className="prose prose-invert max-w-none text-muted-foreground">{project.sizeRequirements || "N/A"}</div>
              </section>
              <section>
                <h3 className="text-lg font-bold font-mono mb-4 border-b border-border pb-2 uppercase tracking-tight">Deliverables</h3>
                <div className="prose prose-invert max-w-none text-muted-foreground">{project.deliverables || "N/A"}</div>
              </section>
            </div>
            
            <section>
              <h3 className="text-lg font-bold font-mono mb-4 border-b border-border pb-2 uppercase tracking-tight">Resources</h3>
              <div className="prose prose-invert max-w-none text-muted-foreground">{project.resources || "N/A"}</div>
            </section>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24 p-6 bg-card border border-border rounded-lg space-y-6">
            <div>
              <h4 className="text-sm font-bold text-muted-foreground mb-1 uppercase tracking-wider">Deadline</h4>
              <p className="text-xl font-mono">{new Date(project.deadline).toLocaleDateString()}</p>
            </div>
            <div>
              <h4 className="text-sm font-bold text-muted-foreground mb-1 uppercase tracking-wider">Payout</h4>
              <p className="text-3xl font-mono font-bold">${project.price}</p>
            </div>

            {project.status === 'available' ? (
              <Button size="lg" className="w-full text-lg h-14" onClick={handleClaim} disabled={claimMutation.isPending} data-testid="button-claim-sidebar">
                {claimMutation.isPending ? "Claiming..." : "Claim Project"}
              </Button>
            ) : (
              <div className="pt-6 border-t border-border">
                <ChatThread projectId={projectId} projectStatus={project.status} />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function ChatThread({ projectId, projectStatus }: { projectId: number, projectStatus: string }) {
  const { data: messages, isLoading } = useListMessages(projectId, { query: { enabled: true, queryKey: getListMessagesQueryKey(projectId), refetchInterval: 5000 } });
  const createMessage = useCreateMessage();
  const queryClient = useQueryClient();
  
  const [content, setContent] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (type: 'text' | 'submission') => {
    if (!content.trim() && !fileUrl.trim()) return;
    
    createMessage.mutate({
      id: projectId,
      data: {
        content,
        type,
        fileUrl: fileUrl || undefined,
        fileName: fileUrl ? fileUrl.split('/').pop() : undefined
      }
    }, {
      onSuccess: () => {
        setContent("");
        setFileUrl("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
        if (type === 'submission') {
          queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        }
      }
    });
  };

  return (
    <div className="flex flex-col h-[500px]">
      <h3 className="font-bold font-mono mb-4 uppercase tracking-tight">Project Thread</h3>
      
      <div className="flex-1 overflow-y-auto space-y-4 pr-2 mb-4 scrollbar-thin">
        {isLoading ? (
          <div className="animate-pulse bg-muted h-10 w-3/4 rounded"></div>
        ) : messages?.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No messages yet.</p>
        ) : (
          messages?.map(msg => (
            <div key={msg.id} className={`p-3 rounded-md border ${msg.senderRole === 'worker' ? 'bg-primary/10 border-primary/20 ml-4' : 'bg-secondary border-border mr-4'}`}>
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-bold font-mono">{msg.senderRole === 'admin' ? 'Admin' : 'You'}</span>
                <span className="text-[10px] text-muted-foreground">{new Date(msg.createdAt).toLocaleTimeString()}</span>
              </div>
              
              {msg.type === 'revision_request' && <Badge variant="destructive" className="mb-2 text-[10px]">Revision Requested</Badge>}
              {msg.type === 'submission' && <Badge className="mb-2 text-[10px] bg-green-600 text-white">Submission</Badge>}
              
              <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
              
              {msg.fileUrl && (
                <a href={msg.fileUrl} target="_blank" rel="noreferrer" className="mt-2 text-xs text-primary underline break-all block">
                  Attachment: {msg.fileName || msg.fileUrl}
                </a>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        {projectStatus === 'claimed' || projectStatus === 'revision' ? (
          <div className="space-y-2">
            <Input 
              placeholder="File URL (optional)" 
              value={fileUrl} 
              onChange={e => setFileUrl(e.target.value)}
              className="text-sm"
              data-testid="input-file-url"
            />
            <div className="flex gap-2">
              <Textarea 
                placeholder="Message or submission notes..." 
                value={content}
                onChange={e => setContent(e.target.value)}
                className="min-h-[80px] resize-none text-sm"
                data-testid="textarea-message"
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => handleSend('text')} disabled={!content.trim() || createMessage.isPending} data-testid="button-send-message">
                Message
              </Button>
              <Button size="sm" className="flex-1" onClick={() => handleSend('submission')} disabled={!fileUrl.trim() || createMessage.isPending} data-testid="button-submit-work">
                Submit Work
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Textarea 
                placeholder="Message..." 
                value={content}
                onChange={e => setContent(e.target.value)}
                className="min-h-[60px] resize-none text-sm"
                data-testid="textarea-message"
              />
              <Button size="icon" className="h-auto shrink-0" onClick={() => handleSend('text')} disabled={!content.trim() || createMessage.isPending} data-testid="button-send-message">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
