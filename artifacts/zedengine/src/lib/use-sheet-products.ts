import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export type SheetProduct = {
  product_name: string;
  variant_type: string;
  variants: string;
  Tags: string; // comma-separated tags from the Tags column
  image_url_1: string;
  image_url_2: string;
  image_url_3: string;
  image_url_4: string;
  image_url_5: string;
  hero_image_number: number;
  Payout: number;
  "Date Created": string; // ISO timestamp
  "Section-heading-1": string;
  "Body-1": string;
  "Link-1": string;
  "Section-heading-2": string;
  "Body-2": string;
  "Link-2": string;
  "Section-heading-3": string;
  "Body-3": string;
  "Section-heading-4": string;
  "Body-4": string;
  "Section-heading-5": string;
  "Body-5": string;
  "Section-heading-6": string;
  "Body-6": string;
};

export type SheetSection = {
  heading: string;
  body: string;
  link?: string;
};

export function getHeroImage(product: SheetProduct): string | null {
  const n = product.hero_image_number;
  if (!n) return product.image_url_1 || null;
  const key = `image_url_${n}` as keyof SheetProduct;
  return (product[key] as string) || product.image_url_1 || null;
}

export function getVariants(product: SheetProduct): string[] {
  if (!product.variants) return [];
  return product.variants.split(",").map((v) => v.trim()).filter(Boolean);
}

export function getSections(product: SheetProduct): SheetSection[] {
  const sections: SheetSection[] = [];
  for (let i = 1; i <= 6; i++) {
    const heading = (product[`Section-heading-${i}` as keyof SheetProduct] as string ?? "").trim();
    const body = (product[`Body-${i}` as keyof SheetProduct] as string ?? "").trim();
    const rawLink = i <= 2 ? (product[`Link-${i}` as keyof SheetProduct] as string ?? "").trim() : "";
    const link = rawLink || undefined;
    if (heading || body) sections.push({ heading, body, link });
  }
  return sections;
}

export function getDaysOnMarket(product: SheetProduct): number {
  const created = new Date(product["Date Created"]);
  if (isNaN(created.getTime())) return 0;
  return Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24));
}

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  const workerId = localStorage.getItem("zedengine_worker_id");
  const headers: Record<string, string> = {};
  if (role) headers["X-Role"] = role;
  if (workerId) headers["X-Worker-Id"] = workerId;
  return headers;
}

export const SHEET_PRODUCTS_KEY = ["sheet-products"];
export const SAMPLE_SHEET_PRODUCTS_KEY = ["sheet-products-sample"];

export function useSheetProducts() {
  return useQuery({
    queryKey: SHEET_PRODUCTS_KEY,
    queryFn: async (): Promise<SheetProduct[]> => {
      const res = await fetch("/api/sheets", { headers: getHeaders() });
      if (!res.ok) throw new Error("Failed to load sheet data");
      const json = await res.json();
      return json.data as SheetProduct[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSampleSheetProducts() {
  return useQuery({
    queryKey: SAMPLE_SHEET_PRODUCTS_KEY,
    queryFn: async (): Promise<SheetProduct[]> => {
      const res = await fetch("/api/sheets/sample", { headers: getHeaders() });
      if (!res.ok) throw new Error("Failed to load sample sheet data");
      const json = await res.json();
      return json.data as SheetProduct[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSheetProduct(productName: string) {
  const { data: products, ...rest } = useSheetProducts();
  const product = products?.find((p) => p.product_name === productName) ?? null;
  return { data: product, ...rest };
}

export function useSampleSheetProduct(productName: string) {
  const { data: products, ...rest } = useSampleSheetProducts();
  const product = products?.find((p) => p.product_name === productName) ?? null;
  return { data: product, ...rest };
}

export function useClaimSheetProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      productName,
      variantName,
      sample,
    }: {
      productName: string;
      variantName?: string;
      sample?: boolean;
    }): Promise<{ project: { id: number } }> => {
      const res = await fetch("/api/sheets/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getHeaders() },
        body: JSON.stringify({ productName, variantName, sample: !!sample }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as any).error ?? "Failed to claim");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHEET_PRODUCTS_KEY });
      queryClient.invalidateQueries({ queryKey: SAMPLE_SHEET_PRODUCTS_KEY });
    },
  });
}
