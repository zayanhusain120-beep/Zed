import { useState, useEffect } from "react";
import { useParams, useLocation, Link } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useGetProject, getGetProjectQueryKey, useCreateProject, useUpdateProject } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X } from "lucide-react";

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
  referenceImages: z.array(z.object({ url: z.string() })).optional()
});

export function AdminProjectForm() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const projectId = Number(id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: project, isLoading: isProjectLoading } = useGetProject(projectId, { 
    query: { enabled: isEditing, queryKey: getGetProjectQueryKey(projectId) } 
  });

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      instructions: "",
      sizeRequirements: "",
      resources: "",
      deliverables: "",
      price: 100,
      deadline: new Date().toISOString().split('T')[0],
      coverImage: "",
      referenceImages: []
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "referenceImages"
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
        deadline: new Date(project.deadline).toISOString().split('T')[0],
        coverImage: project.coverImage || "",
        referenceImages: project.referenceImages?.map(url => ({ url })) || []
      });
    }
  }, [isEditing, project, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const payload = {
      ...values,
      referenceImages: values.referenceImages?.map(f => f.url).filter(Boolean) || []
    };

    if (isEditing) {
      updateMutation.mutate({ id: projectId, data: payload }, {
        onSuccess: () => {
          toast({ title: "Project updated successfully" });
          queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
          setLocation(`/admin/projects/${projectId}`);
        }
      });
    } else {
      createMutation.mutate({ data: payload }, {
        onSuccess: (newProject) => {
          toast({ title: "Project created successfully" });
          setLocation(`/admin/projects/${newProject.id}`);
        }
      });
    }
  };

  if (isEditing && isProjectLoading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse w-8 h-8 bg-primary"></div></div>;

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <header className="px-8 py-4 border-b border-border flex items-center bg-card">
        <Button asChild variant="ghost" size="sm" className="gap-2 mr-4" data-testid="button-back">
          <Link href={isEditing ? `/admin/projects/${projectId}` : "/admin"}><ArrowLeft className="w-4 h-4" /> Back</Link>
        </Button>
        <h1 className="text-xl font-bold font-mono uppercase tracking-tight">{isEditing ? 'Edit Project' : 'New Project'}</h1>
      </header>

      <main className="max-w-3xl mx-auto p-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <div className="p-6 bg-card border border-border rounded-lg space-y-6">
              <h2 className="text-lg font-bold font-mono uppercase tracking-tight border-b border-border pb-2">Basic Info</h2>
              
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Title</FormLabel>
                  <FormControl><Input {...field} data-testid="input-title" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="price" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fixed Price ($)</FormLabel>
                    <FormControl><Input type="number" {...field} data-testid="input-price" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="deadline" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deadline (Date)</FormLabel>
                    <FormControl><Input type="date" {...field} data-testid="input-deadline" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Short Description</FormLabel>
                  <FormControl><Textarea {...field} className="h-20" data-testid="input-description" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <div className="p-6 bg-card border border-border rounded-lg space-y-6">
              <h2 className="text-lg font-bold font-mono uppercase tracking-tight border-b border-border pb-2">Requirements</h2>
              
              <FormField control={form.control} name="instructions" render={({ field }) => (
                <FormItem>
                  <FormLabel>Detailed Instructions</FormLabel>
                  <FormControl><Textarea {...field} className="h-40 font-mono text-sm" data-testid="input-instructions" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="sizeRequirements" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Size/Polycount Limits</FormLabel>
                    <FormControl><Textarea {...field} data-testid="input-size" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="deliverables" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Required Deliverables (Formats)</FormLabel>
                    <FormControl><Textarea {...field} data-testid="input-deliverables" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="resources" render={({ field }) => (
                <FormItem>
                  <FormLabel>Resources (Links, Base meshes)</FormLabel>
                  <FormControl><Textarea {...field} data-testid="input-resources" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <div className="p-6 bg-card border border-border rounded-lg space-y-6">
              <h2 className="text-lg font-bold font-mono uppercase tracking-tight border-b border-border pb-2">Media</h2>
              
              <FormField control={form.control} name="coverImage" render={({ field }) => (
                <FormItem>
                  <FormLabel>Cover Image URL</FormLabel>
                  <FormControl><Input {...field} data-testid="input-cover" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />

              <div>
                <div className="flex justify-between items-center mb-4">
                  <FormLabel>Reference Images</FormLabel>
                  <Button type="button" variant="outline" size="sm" onClick={() => append({ url: "" })}><Plus className="w-4 h-4 mr-2"/> Add Image URL</Button>
                </div>
                <div className="space-y-3">
                  {fields.map((field, index) => (
                    <div key={field.id} className="flex gap-2">
                      <FormField control={form.control} name={`referenceImages.${index}.url`} render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl><Input {...field} placeholder="https://..." data-testid={`input-ref-${index}`} /></FormControl>
                        </FormItem>
                      )} />
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}><X className="w-4 h-4"/></Button>
                    </div>
                  ))}
                  {fields.length === 0 && <p className="text-sm text-muted-foreground italic">No reference images added.</p>}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Button type="button" variant="ghost" onClick={() => setLocation(isEditing ? `/admin/projects/${projectId}` : "/admin")}>Cancel</Button>
              <Button type="submit" size="lg" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-project">
                {isEditing ? "Save Changes" : "Create Project"}
              </Button>
            </div>
          </form>
        </Form>
      </main>
    </div>
  );
}
