import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export type SheetProduct = {
  product_name: string;
  variant_name: string;
  image_url_1: string;
  image_url_2: string;
  image_url_3: string;
  image_url_4: string;
  image_url_5: string;
  hero_image_number: number;
  Payout: number;
  "Section-heading-1": string;
  "Body-1": string;
  "Section-heading-2": string;
  "Body-2": string;
  "Section-heading-3": string;
  "Body-3": string;
  "Section-heading-4": string;
  "Body-4": string;
  "Section-heading-5": string;
  "Body-5": string;
  "Section-heading-6": string;
  "Body-6": string;
};

export function getHeroImage(product: SheetProduct): string | null {
  const n = product.hero_image_number;
  if (!n) return product.image_url_1 || null;
  const key = `image_url_${n}` as keyof SheetProduct;
  return (product[key] as string) || product.image_url_1 || null;
}

export function getSections(
  product: SheetProduct
): Array<{ heading: string; body: string }> {
  const sections: Array<{ heading: string; body: string }> = [];
  for (let i = 1; i <= 6; i++) {
    const heading = (product[`Section-heading-${i}` as keyof SheetProduct] as string ?? "").trim();
    const body = (product[`Body-${i}` as keyof SheetProduct] as string ?? "").trim();
    if (heading || body) sections.push({ heading, body });
  }
  return sections;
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

export function useSheetProduct(productName: string, variantName?: string) {
  const { data: products, ...rest } = useSheetProducts();
  const product = products?.find(
    (p) =>
      p.product_name === productName &&
      (!variantName || p.variant_name === variantName)
  ) ?? null;
  return { data: product, ...rest };
}

export function useClaimSheetProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      productName,
      variantName,
    }: {
      productName: string;
      variantName?: string;
    }): Promise<{ project: { id: number } }> => {
      const res = await fetch("/api/sheets/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getHeaders() },
        body: JSON.stringify({ productName, variantName }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as any).error ?? "Failed to claim");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHEET_PRODUCTS_KEY });
    },
  });
}
