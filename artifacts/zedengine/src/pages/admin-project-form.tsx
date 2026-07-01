import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useGetProject,
  getGetProjectQueryKey,
  useCreateProject,
  useUpdateProject,
  useDeleteProject,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X, Flag, Trash2 } from "lucide-react";

const milestoneSchema = z.object({
  title: z.string().min(1, "Title required"),
  dueDate: z.string().min(1, "Due date required"),
});

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  instructions: z.string().optional(),
  sizeRequirements: z.string().optional(),
  resources: z.string().optional(),
  deliverables: z.string().optional(),
  price: z.coerce.number().min(1, "Price must be greater than 0"),
  deadline: z.string().min(1, "Deadline is required"),
  coverImage: z.string().optional(),
  referenceImages: z.array(z.object({ url: z.string() })).optional(),
  milestones: z.array(milestoneSchema).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function AdminProjectForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const projectId = Number(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: project, isLoading: isProjectLoading } = useGetProject(projectId, {
    query: { enabled: isEditing, queryKey: getGetProjectQueryKey(projectId) },
  });

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();
  const deleteMutation = useDeleteProject();

  const handleDelete = () => {
    if (!confirm("Delete this project permanently?")) return;
    deleteMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project deleted" });
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        window.history.back();
      },
      onError: () => toast({ title: "Failed to delete", variant: "destructive" }),
    });
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      instructions: "",
      sizeRequirements: "",
      resources: "",
      deliverables: "",
      price: 100,
      deadline: new Date().toISOString().split("T")[0],
      coverImage: "",
      referenceImages: [],
      milestones: [],
    },
  });

  const { fields: refFields, append: appendRef, remove: removeRef } = useFieldArray({
    control: form.control,
    name: "referenceImages",
  });

  const { fields: msFields, append: appendMs, remove: removeMs } = useFieldArray({
    control: form.control,
    name: "milestones",
  });

  useEffect(() => {
    if (isEditing && project) {
      form.reset({
        title: project.title,
        description: project.description || "",
        instructions: project.instructions || "",
        sizeRequirements: project.sizeRequirements || "",
        resources: project.resources || "",
        deliverables: project.deliverables || "",
        price: project.price,
        deadline: new Date(project.deadline).toISOString().split("T")[0],
        coverImage: project.coverImage || "",
        referenceImages: project.referenceImages?.map((url) => ({ url })) || [],
        milestones: (project.milestones ?? []).map((m: any) => ({
          title: m.title,
          dueDate: m.dueDate,
        })),
      });
    }
  }, [isEditing, project, form]);

  const onSubmit = (values: FormValues) => {
    const payload = {
      ...values,
      referenceImages: values.referenceImages?.map((f) => f.url).filter(Boolean) || [],
      milestones: values.milestones?.filter((m) => m.title && m.dueDate) || [],
    };

    if (isEditing) {
      updateMutation.mutate(
        { id: projectId, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Project updated" });
            queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
            queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
            setLocation(`/admin/projects/${projectId}`);
          },
          onError: () => toast({ title: "Failed to update", variant: "destructive" }),
        },
      );
    } else {
      createMutation.mutate(
        { data: payload },
        {
          onSuccess: (newProject) => {
            toast({ title: "Project created" });
            queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
            setLocation(`/admin/projects/${newProject.id}`);
          },
          onError: () => toast({ title: "Failed to create", variant: "destructive" }),
        },
      );
    }
  };

  if (isEditing && isProjectLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="min-h-full">
      {/* Page header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-[15px] font-semibold flex-1">{isEditing ? "Edit Project" : "New Project"}</h1>
        {isEditing && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="p-1.5 text-destructive/40 hover:text-destructive transition-colors rounded-md hover:bg-secondary"
            title="Delete project"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8 pb-20">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {/* Basic info */}
            <Section title="Basic Info">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Title</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-title" className="rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fixed Price ($)</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} data-testid="input-price" className="rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="deadline"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Final Deadline</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-deadline" className="rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Short Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} className="h-20 rounded-xl" data-testid="input-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            {/* Milestones */}
            <Section title="Milestones">
              <p className="text-[12px] text-muted-foreground -mt-2">
                Break deliverables into dated checkpoints. Workers see these on claim.
              </p>
              <div className="space-y-3">
                {msFields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-[1fr_160px_auto] gap-2 items-start">
                    <FormField
                      control={form.control}
                      name={`milestones.${index}.title`}
                      render={({ field }) => (
                        <FormItem>
                          {index === 0 && <FormLabel className="text-[11px]">Milestone</FormLabel>}
                          <FormControl>
                            <Input {...field} placeholder="e.g. Block-out mesh" className="rounded-xl" data-testid={`input-ms-title-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`milestones.${index}.dueDate`}
                      render={({ field }) => (
                        <FormItem>
                          {index === 0 && <FormLabel className="text-[11px]">Due Date</FormLabel>}
                          <FormControl>
                            <Input type="date" {...field} className="rounded-xl" data-testid={`input-ms-date-${index}`} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={`shrink-0 rounded-xl ${index === 0 ? "mt-6" : ""}`}
                      onClick={() => removeMs(index)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
                {msFields.length === 0 && (
                  <p className="text-sm text-muted-foreground">No milestones added.</p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl gap-1.5 h-8 mt-1"
                onClick={() => appendMs({ title: "", dueDate: new Date().toISOString().split("T")[0] })}
              >
                <Flag className="w-3.5 h-3.5" />Add Milestone
              </Button>
            </Section>

            {/* Requirements */}
            <Section title="Requirements">
              <FormField
                control={form.control}
                name="instructions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Detailed Instructions</FormLabel>
                    <FormControl>
                      <Textarea {...field} className="h-36 font-mono text-sm rounded-xl" data-testid="input-instructions" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="deliverables"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Required Deliverables</FormLabel>
                      <FormControl>
                        <Textarea {...field} className="rounded-xl" data-testid="input-deliverables" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sizeRequirements"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Size / Polycount Limits</FormLabel>
                      <FormControl>
                        <Textarea {...field} className="rounded-xl" data-testid="input-size" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="resources"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Resources (links, base meshes)</FormLabel>
                    <FormControl>
                      <Textarea {...field} className="rounded-xl" data-testid="input-resources" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            {/* Media */}
            <Section title="Media">
              <FormField
                control={form.control}
                name="coverImage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cover Image URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="https://…" data-testid="input-cover" className="rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <div className="flex justify-between items-center mb-3">
                  <p className="text-sm font-medium leading-none">Reference Images</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-xl gap-1.5 h-8"
                    onClick={() => appendRef({ url: "" })}
                  >
                    <Plus className="w-3.5 h-3.5" />Add Image
                  </Button>
                </div>
                <div className="space-y-2">
                  {refFields.map((field, index) => (
                    <div key={field.id} className="flex gap-2">
                      <FormField
                        control={form.control}
                        name={`referenceImages.${index}.url`}
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input
                                {...field}
                                placeholder="https://…"
                                data-testid={`input-ref-${index}`}
                                className="rounded-xl"
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 rounded-xl"
                        onClick={() => removeRef(index)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                  {refFields.length === 0 && (
                    <p className="text-sm text-muted-foreground">No reference images added.</p>
                  )}
                </div>
              </div>
            </Section>

            {/* Actions */}
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl"
                onClick={() => setLocation(isEditing ? `/admin/projects/${projectId}` : "/admin")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="lg"
                className="rounded-xl px-8"
                disabled={isBusy}
                data-testid="button-save-project"
              >
                {isBusy ? "Saving…" : isEditing ? "Save Changes" : "Create Project"}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-zinc-900 rounded-2xl p-6 space-y-5">
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-3">
        {title}
      </h2>
      {children}
    </div>
  );
}
