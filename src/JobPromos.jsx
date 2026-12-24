import { ArrowUpRight, BookOpen, Code2, FileText, FolderOpen } from "lucide-react";
import "./job-promos.css";

const whatsapp = (message) => `https://wa.me/918391808784?text=${encodeURIComponent(message)}`;

export default function JobPromos({ jobTitle }) {
  const forJob = jobTitle ? ` for the "${jobTitle}" job` : "";
  const cards = [
    { title: "Check my resume", color: "green", text: "Get feedback on WhatsApp", Icon: FileText,
      href: whatsapp(`Hi ProjectDuniya, please check my resume${forJob}. I will attach it here.`) },
    { title: "Explore projects", color: "blue", text: "Visit projectduniya.com", Icon: FolderOpen,
      href: "https://projectduniya.com/" },
    { title: "Career resources", color: "orange", text: "Read guides on our blog", Icon: BookOpen,
      href: "https://blogs.projectduniya.com/" },
    { title: "Custom projects", color: "purple", text: "Tell us what you need", Icon: Code2,
      href: whatsapp("Hi ProjectDuniya, I need a custom project. My topic is: ") },
  ];

  return (
    <nav className="job-promos" aria-label="More from ProjectDuniya">
      {cards.map(({ title, text, Icon, href, color }) => (
        <a key={title} className={`job-promo--${color}`} href={href} target="_blank" rel="noopener">
          <i className="job-promo__icon"><Icon size={20} aria-hidden="true" /></i>
          <span><strong>{title}</strong><small>{text}</small></span>
          <ArrowUpRight className="job-promo__arrow" size={18} aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}