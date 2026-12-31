import { Mail, UserRound } from "lucide-react";

// Íconos de las cuentas con las que se inicia sesión (Epic, Riot, Xbox, Google, Trainer Club…), para los chips
// de "¿Con qué inicias sesión?" de las páginas de compra.
export default function PlatformIcon({ id, size = 22 }: { id: string; size?: number }) {
  if (id === "email") return <Mail size={size} aria-hidden />;
  if (id === "hoyo") return <UserRound size={size} aria-hidden />;
  if (id === "twitter") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
  if (id === "roblox") return ( // dos cuadrados girados
    <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" width={size} height={size}>
      <path transform="rotate(15 12 12)" d="M3.5 3.5h17v17h-17zM9.5 9.5v5h5v-5z" />
    </svg>
  );
  if (id === "ptc") return ( // Pokémon Trainer Club: una Poké Ball sencilla
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width={size} height={size}>
      <circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
  if (id === "riot") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M12.534 21.77L9.22 18.5H4.5v-14h15v14h-4.737l-2.229 3.27zM6.5 6.5v10h3.72l1.78 2.42 1.78-2.42H17.5v-10H6.5zm2 2h7v1.5h-7V8.5zm0 3h7v1.5h-7V11.5zm0 3h5v1.5h-5V14.5z"/>
    </svg>
  );
  if (id === "epic") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M3 2h18v2H3zm0 18h18v2H3zM3 2v20h2V2zm16 0v20h2V2zM8 7h8v2H8zm0 4h8v2H8zm0 4h5v2H8z"/>
    </svg>
  );
  if (id === "xbox") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M4.102 5.384C2.795 6.99 2 9.05 2 11.3c0 3.117 1.538 5.876 3.903 7.575C7.25 16.454 9.8 13.587 12 11.3c2.2 2.287 4.75 5.154 6.097 7.575A9.93 9.93 0 0 0 22 11.3c0-2.25-.795-4.31-2.102-5.916 0 0-1.575-1.885-3.82.204C14.898 6.568 13.37 8.17 12 9.6c-1.37-1.43-2.899-3.032-4.078-4.012-2.245-2.09-3.82-.204-3.82-.204ZM12 2c-1.73 0-3.355.43-4.773 1.19C8.465 1.94 10.62 3.8 12 5.3c1.38-1.5 3.535-3.36 4.773-2.11A9.952 9.952 0 0 0 12 2Z"/>
    </svg>
  );
  if (id === "facebook") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.313 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.885v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"/>
    </svg>
  );
  if (id === "google") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/>
    </svg>
  );
  if (id === "playstation") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M8.984 2.596v14.47l3.915 1.338V6.688c0-.676.3-1.15.78-.983.6.207.72.9.72 1.575v5.645c1.74.976 4.8.107 4.8-3.584 0-3.794-1.62-5.423-4.8-6.36-1.2-.366-3.315-.69-5.415-.385zM0 17.34l5.04 1.664V16.56L0 14.924v2.416zm5.04 1.664l4.575-1.49V16.08l-4.575 1.489v1.435z"/>
    </svg>
  );
  if (id === "steam") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"/>
    </svg>
  );
  if (id === "apple") return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.54 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701z"/>
    </svg>
  );
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size}>
      <path d="M9 2C7.9 2 7 2.9 7 4v1H4C2.9 5 2 5.9 2 7v13c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2h-3V4c0-1.1-.9-2-2-2H9zm0 2h6v1H9V4zm-5 3h16v13H4V7zm3 2v2h2V9H7zm4 0v2h2V9h-2zm4 0v2h2V9h-2zM7 13v2h2v-2H7zm4 0v2h2v-2h-2zm4 0v2h2v-2h-2z"/>
    </svg>
  );
}
