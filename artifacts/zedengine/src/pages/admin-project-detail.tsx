import { useParams, useLocation, Link } from "wouter";
import { useGetProject, getGetProjectQueryKey, useUpdateProject, useApproveProject, useMarkProjectPaid, useDeleteProject, useListMessages, getListMessagesQueryKey, useCreateMessage, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Edit, CheckCircle, DollarSign, AlertCircle, Trash2 } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";

export function AdminProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const [, setLocation] = useLocation();
  const { data: project, isLoading } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  
  const updateMutation = useUpdateProject();
  const approveMutation = useApproveProject();
  const paidMutation = useMarkProjectPaid();
  const deleteMutation = useDeleteProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [emblaRef] = useEmblaCarousel();

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse w-8 h-8 bg-primary"></div></div>;
  if (!project) return <div>Project not found</div>;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });

  const handleRequestRevision = () => {
    updateMutation.mutate({ id: projectId, data: { status: 'revision' } }, {
      onSuccess: () => {
        toast({ title: "Revision requested" });
        invalidate();
      }
    });
  };

  const handleApprove = () => {
    approveMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project approved" });
        invalidate();
      }
    });
  };

  const handleMarkPaid = () => {
    paidMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project marked as paid" });
        invalidate();
      }
    });
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this project?")) {
      deleteMutation.mutate({ id: projectId }, {
        onSuccess: () => {
          toast({ title: "Project deleted" });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setLocation("/admin");
        }
      });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <header className="px-8 py-4 border-b border-border flex justify-between items-center sticky top-0 bg-background/80 backdrop-blur z-10">
        <Button asChild variant="ghost" size="sm" className="gap-2" data-testid="button-back">
          <Link href="/admin"><ArrowLeft className="w-4 h-4" /> Back to Dashboard</Link>
        </Button>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" className="gap-2 text-destructive hover:text-destructive" onClick={handleDelete} disabled={deleteMutation.isPending} data-testid="button-delete-project">
            <Trash2 className="w-4 h-4" /> Delete
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link href={`/admin/projects/${projectId}/edit`}><Edit className="w-4 h-4" /> Edit Project</Link>
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 space-y-10">
          <div>
            <div className="flex items-center gap-4 mb-4">
              <h1 className="text-4xl font-bold">{project.title}</h1>
              <Badge className="font-mono uppercase text-lg px-3 py-1">{project.status}</Badge>
            </div>
            
            {project.claimedByName && (
              <p className="text-muted-foreground mb-6 font-mono text-sm">Assigned to: <span className="text-foreground font-bold">{project.claimedByName}</span></p>
            )}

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
        </div>

        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 bg-card border border-border rounded-lg space-y-6">
            <h3 className="font-bold font-mono uppercase tracking-tight border-b border-border pb-2">Admin Controls</h3>
            
            {project.status === 'submitted' && (
              <div className="grid grid-cols-1 gap-3">
                <Button onClick={handleApprove} className="w-full bg-green-600 hover:bg-green-700 text-white gap-2 h-12 text-md" disabled={approveMutation.isPending} data-testid="button-approve">
                  <CheckCircle className="w-5 h-5" /> Approve Delivery
                </Button>
                <Button onClick={handleRequestRevision} variant="destructive" className="w-full gap-2 h-12 text-md" disabled={updateMutation.isPending} data-testid="button-request-revision">
                  <AlertCircle className="w-5 h-5" /> Request Revision
                </Button>
              </div>
            )}

            {project.status === 'approved' && (
              <Button onClick={handleMarkPaid} className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2 h-14 text-lg" disabled={paidMutation.isPending} data-testid="button-mark-paid">
                <DollarSign className="w-6 h-6" /> Mark Paid
              </Button>
            )}

            {project.status !== 'submitted' && project.status !== 'approved' && (
              <div className="text-sm text-muted-foreground text-center py-4 border border-dashed border-border rounded">
                No actions available for current status.
              </div>
            )}
          </div>

          <div className="p-6 bg-card border border-border rounded-lg h-[600px] flex flex-col">
            <AdminChatThread projectId={projectId} />
          </div>
        </div>
      </main>
    </div>
  );
}

function AdminChatThread({ projectId }: { projectId: number }) {
  const { data: messages, isLoading } = useListMessages(projectId, { query: { enabled: true, queryKey: getListMessagesQueryKey(projectId), refetchInterval: 5000 } });
  const createMessage = useCreateMessage();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (type: 'text' | 'revision_request') => {
    if (!content.trim()) return;
    createMessage.mutate({
      id: projectId,
      data: { content, type }
    }, {
      onSuccess: () => {
        setContent("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
      }
    });
  };

  return (
    <>
      <h3 className="font-bold font-mono mb-4 uppercase tracking-tight">Communication</h3>
      
      <div className="flex-1 overflow-y-auto space-y-4 pr-2 mb-4 scrollbar-thin">
        {isLoading ? (
          <div className="animate-pulse bg-muted h-10 w-3/4 rounded"></div>
        ) : messages?.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No messages yet.</p>
        ) : (
          messages?.map(msg => (
            <div key={msg.id} className={`p-3 rounded-md border ${msg.senderRole === 'admin' ? 'bg-primary/10 border-primary/20 ml-4' : 'bg-secondary border-border mr-4'}`}>
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-xs font-bold font-mono">{msg.senderRole === 'admin' ? 'You' : 'Worker'}</span>
              </div>
              {msg.type === 'submission' && <Badge className="mb-2 text-[10px] bg-green-600">Submission</Badge>}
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

      <div className="space-y-2 pt-4 border-t border-border shrink-0">
        <Textarea 
          placeholder="Message to worker..." 
          value={content}
          onChange={e => setContent(e.target.value)}
          className="min-h-[80px] resize-none text-sm"
          data-testid="textarea-admin-message"
        />
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="flex-1" onClick={() => handleSend('text')} disabled={!content.trim() || createMessage.isPending} data-testid="button-send-message">
            Send Message
          </Button>
          <Button size="sm" variant="destructive" className="flex-1" onClick={() => handleSend('revision_request')} disabled={!content.trim() || createMessage.isPending} data-testid="button-send-revision">
            Req Revision
          </Button>
        </div>
      </div>
    </>
  );
}
