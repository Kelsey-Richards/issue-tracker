import { toast } from "@/components/ui/toast";

// Show a small notification after an action succeeds or fails.
export function notify(title: string, type: "success" | "error" = "success") {
  toast.add({ title, type });
}
