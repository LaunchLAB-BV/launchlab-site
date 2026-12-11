import { LinkButton } from "@/components/ui";
import { Wordmark } from "@/components/Wordmark";

export default function NotFound() {
  return (
    <main id="inhoud" className="mx-auto max-w-md px-4 py-16 text-center">
      <Wordmark size={30} />
      <h1 className="mt-8 text-2xl font-bold">Niet gevonden</h1>
      <p className="mt-2 text-muted">Deze pagina bestaat niet (meer), of je hebt er geen toegang toe. Misschien is het plan verwijderd of niet meer zichtbaar.</p>
      <LinkButton href="/ontdekken" className="mt-6">Ontdek plannen</LinkButton>
    </main>
  );
}
