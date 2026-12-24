import { BookOpen, Code2, FileText, FolderOpen } from "lucide-react";
import "./job-promos.css";

const whatsapp = (message) => `https://wa.me/918391808784?text=${encodeURIComponent(message)}`;

export default function JobPromos({ jobTitle }) {
  const forJob = jobTitle ? ` for the "${jobTitle}" job` : "";
  const cards = [
    { title: "Check my resume", text: "Get feedback on WhatsApp", Icon: FileText,
      href: whatsapp(`Hi ProjectDuniya, please check my resume${forJob}. I will attach it here.`) },
    { title: "Explore projects", text: "Visit projectduniya.com", Icon: FolderOpen,
      href: "https://projectduniya.com/" },
    { title: "Career resources", text: "Read guides on our blog", Icon: BookOpen,
      href: "https://blogs.projectduniya.com/" },
    { title: "Custom projects", text: "Tell us what you need", Icon: Code2,
      href: whatsapp("Hi ProjectDuniya, I need a custom project. My topic is: ") },
  ];

  return (
    <nav className="job-promos" aria-label="More from ProjectDuniya">
      {cards.map(({ title, text, Icon, href }) => (
        <a key={title} href={href} target="_blank" rel="noopener">
          <Icon size={18} aria-hidden="true" />
          <span><strong>{title}</strong><small>{text}</small></span>
        </a>
      ))}
    </nav>
  );
}