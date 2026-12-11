import { Wordmark } from "@/components/Wordmark";

export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main id="inhoud" className="mx-auto max-w-md px-4 py-16 text-center">
      <Wordmark size={30} />
      <h1 className="mt-8 text-2xl font-bold">Je bent offline</h1>
      <p className="mt-2 text-muted">Plannen bekijken, meedoen en chatten werkt alleen met internet. Zodra je weer verbinding hebt, kun je verder.</p>
    </main>
  );
}
