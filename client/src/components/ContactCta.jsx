// components/ContactCta.jsx — [P2 · Parte C] bloque "Contact us" del final de Home y News.
// También se usa al final de la página de noticias (en la P1 el HTML estaba copiado en las dos páginas).
export default function ContactCta() {
  return (
    <section className="section" aria-labelledby="contact-title">
      <div className="container">
        <div className="cta">
          <h2 id="contact-title">Contact us</h2>
          <p>Questions, ideas or feedback? Drop us an email — we value your support.</p>
          <a className="btn btn--light" href="mailto:deportes@cunef.edu">Email deportes@cunef.edu</a>
        </div>
      </div>
    </section>
  )
}
