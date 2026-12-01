import "./globals.css";
export const metadata = { title: "EduSphere", description: "Learning platform" };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
