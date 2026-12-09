import type { PageId } from "./routes";

/** Props que recibe cada pantalla del shell. */
export interface PageProps {
  params: URLSearchParams;
  navigate: (to: string) => void;
  page: PageId;
}
