export interface ExperienceDetail {
  role: string;
  company: string;
  date: string;
  responsibilities: readonly string[];
}

export interface EducationDetail {
  degree: string;
  institution: string;
  date: string;
  detail: string;
}

export interface Translations {
  nav: {
    projects: string;
    skills: string;
    about: string;
    education: string;
    contact: string;
    resume: string;
    switchToEnglish: string;
    switchToSpanish: string;
  };
  hero: {
    title: string;
    role: string;
    viewProjects: string;
    downloadCV: string;
    contactMe: string;
    scrollDown: string;
  };
  projects: {
    title: string;
    demo: string;
    code: string;
    video: string;
    codeNotAvailable: string;
    error: string;
    closeButton: string;
    imagePreview: string;
    clickToEnlarge: string;
    videoNotSupported: string;
    scrollToExplore: string;
    readMore: string;
    projectDetails: string;
  };
  about: {
    title: string;
    description: string;
    skillsTitle: string;
    experienceTitle: string;
    missionReport: string;
    skillCategories: {
      webFrontend: string;
      appDevelopment: string; // Renombrada desde mobileDevelopment
      backend: string;
      databases: string;
      devopsPlatforms: string;
      softSkills: string;
    };
    softSkillsList: readonly string[];
    experienceDetails: readonly ExperienceDetail[];
    imagePreview: string;
    clickToEnlarge: string;
    videoNotSupported: string;
    scrollToExplore: string;
    readMore: string;
    projectDetails: string;
  };
  education: {
    title: string;
    subtitle: string;
    items: readonly EducationDetail[];
  };
  contact: {
    title: string;
    name: string;
    email: string;
    message: string;
    send: string;
    namePlaceholder?: string;
    emailPlaceholder?: string;
    messagePlaceholder?: string;
    description: string;
    whatsappMessage: string;
    whatsappButton: string;
    emailDescription: string;
  };
  footer: {
    rights: string;
    madeWith: {
      text1: string;
      text2: string;
      text3: string;
    };
    builtWith: string;
    technologies: string;
    author: string;
    backToTop: string;
  };
  common: {
    backToTop: string;
  };
  ui: {
    available: string;
    tagline: readonly [string, string, string];
    scroll: string;
    projectsHeading: readonly [string, string];
    projectsIntro: string;
    privateCode: string;
    aboutHeading: readonly [string, string];
    aboutFacts: readonly { label: string; value: string }[];
    stackTitle: string;
    journeyTitle: string;
    educationHeading: readonly [string, string];
    contactHeading: readonly [string, string];
    contactIntro: string;
    copyEmail: string;
    copied: string;
    stackBand: string;
    tourHint: string;
    tourNav: string;
    tourOverview: string;
    tourMoonsStack: string;
    tourSystem: string;
    tourPlanets: string;
    tourMoons: string;
    tourOrbit: string;
    tourAu: string;
    welcomeKicker: string;
    welcomeTitle: readonly [string, string];
    /** palabra del título que lleva el acento serif (el nombre) */
    welcomeAccent: 0 | 1;
    welcomeStart: string;
    destination: string;
    aboutStatement: readonly [string, string];
    /** dato secundario, en texto pequeño bajo la frase */
    aboutNote: string;
    capabilitiesTitle: string;
    /** lo que hago: una entrada por grupo de CAPABILITIES (mismo orden) */
    capabilities: readonly string[];
    /** nombre completo (sin tilde en inglés) */
    name: string;
    /** etiqueta del planeta propio en la escena */
    homePlanet: string;
    showDetails: string;
    hideDetails: string;
  };
}

export interface LanguageTranslations {
  en: Translations;
  es: Translations;
}

const translations: LanguageTranslations = {
  en: {
    nav: {
      projects: "Projects",
      skills: "Skills",
      about: "About Me",
      education: "Education",
      contact: "Contact",
      resume: "Resume",
      switchToEnglish: "Switch to English",
      switchToSpanish: "Cambiar a Español"
    },
    hero: {
      title: "Hello, I'm",
      role: "Software Developer",
      viewProjects: "View Projects",
      downloadCV: "Download CV",
      contactMe: "Contact Me",
      scrollDown: "Start scrolling"
    },
    projects: {
      title: "Projects",
      demo: "Demo",
      code: "Code",
      video: "Video",
      codeNotAvailable: "Code Not Available",
      error: "This project is private or is under a confidentiality agreement.",
      closeButton: "Close",
      imagePreview: "Project Preview",
      clickToEnlarge: "Click to enlarge image",
      videoNotSupported: "Your browser does not support the video tag.",
      scrollToExplore: "Scroll to explore",
      readMore: "Read More",
      projectDetails: "Project Details"
    },
    about: {
      title: "About Me",
      description: "Software developer with +3 years of experience creating innovative digital solutions. Specialized in web development, mobile apps, automation and AI. I have modernized financial platforms, developed real-time systems for currencies, implemented AI solutions and created tools that significantly optimize operational efficiency.",
      skillsTitle: "My Skills",
      experienceTitle: "Professional Experience",
      missionReport: "Mission report",
      experienceDetails: [
        {
          role: "Professional Internship",
          company: "Centro Nacional de Consultoría (CNC)",
          date: "Apr 2024 - May 2025",
          responsibilities: [
            "Contributed to the maintenance and development of web applications using React.js, PHP, and Python (Django, FastAPI).",
            "Worked in a multidisciplinary team, collaborating with designers and managers to deliver effective solutions.",
            "Participated in the full development cycle, from feature implementation to testing support.",
            "Gained experience with AWS for application deployment and management."
          ]
        },
        {
          role: "Freelance Developer",
          company: "Independent Projects",
          date: "Jan 2024 - Present",
          responsibilities: [
            "Created automation bots and scripts to streamline repetitive tasks for various clients.",
            "Developed custom applications for advanced PDF manipulation and data extraction.",
            "Managed client communication, requirement gathering, and project delivery from start to finish."
          ]
        },
        {
          role: "Software Developer",
          company: "ColCambios",
          date: "Oct 2022 - Nov 2023",
          responsibilities: [
            "Complete frontend and backend remodeling of a currency exchange platform. Collaborated with another developer to modernize the interface and improve system functionality.",
            "Developed a cross-platform mobile application with React Native for web administration management.",
            "Built a complex real-time system to obtain exchange rates against different currencies with high precision and real-time updates.",
            "Handled both frontend (React.js) and backend (Node.js, Express.js) tasks in a two-person collaborative team."
          ]
        }
      ],
      skillCategories: {
        webFrontend: "Web Frontend",
        appDevelopment: "Applications Development",
        backend: "Backend",
        databases: "Databases & BaaS",
        devopsPlatforms: "DevOps & Platforms",
        softSkills: "Soft Skills"
      },
      softSkillsList: [
        "Teamwork",
        "Assertive Communication",
        "Analytical Skills",
        "Problem Solving",
        "Continuous Learning"
      ],
      imagePreview: "Project Preview",
      clickToEnlarge: "Click to enlarge image",
      videoNotSupported: "Your browser does not support the video tag.",
      scrollToExplore: "Scroll to explore",
      readMore: "Read More",
      projectDetails: "Project Details"
    },
    education: {
      title: "Academic Background",
      subtitle: "Constellation of achievements",
      items: [
        {
          degree: "Technologist in Software Analysis and Development",
          institution: "SENA",
          date: "2023 - 2025",
          detail: "Practical software engineering training focused on analysis, implementation, testing and deployment."
        },
        {
          degree: "Undergraduate Degree in Systems Engineering",
          institution: "Universidad Nacional Abierta y a Distancia UNAD",
          date: "2024 - Present",
          detail: "Formal engineering path in progress, strengthening architecture, systems thinking and project delivery."
        }
      ]
    },
    contact: {
      title: "Contact",
      name: "Name",
      email: "Email",
      message: "Message",
      send: "Send Message",
      namePlaceholder: "Your Name",
      emailPlaceholder: "your@email.com",
      messagePlaceholder: "Your message...",
      description: "Have a project in mind? Let's talk!",
      whatsappMessage: "Hello! I'm interested in contacting you for a project.",
      whatsappButton: "Contact via WhatsApp",
      emailDescription: "Or write me directly at:"
    },
    footer: {
      rights: "All rights reserved.",
      madeWith: {
        text1: "Made with",
        text2: "by",
        text3: "and"
      },
      builtWith: "Built with",
      technologies: "Astro, TypeScript, Three.js, Tailwind CSS, Lenis & GSAP",
      author: "Nicolas Rivera",
      backToTop: "Back to Top"
    },
    common: {
      backToTop: "Back to Top"
    },
    ui: {
      available: "Available for new projects",
      tagline: ["I build digital products", "that actually work", "— from idea to deployment."],
      scroll: "Scroll",
      projectsHeading: ["Some of", "my projects"],
      projectsIntro: "A selection of products I have designed and built — from financial platforms to AI-powered tools.",
      privateCode: "Private code",
      aboutHeading: ["Code with", "purpose"],
      aboutFacts: [
        { label: "Based in", value: "Colombia" },
        { label: "Focus", value: "Software · AI" },
        { label: "Languages", value: "Spanish · English" }
      ],
      stackTitle: "Stack",
      journeyTitle: "Experience",
      educationHeading: ["Academic", "background"],
      contactHeading: ["Have a project", "in mind?"],
      contactIntro: "I'm open to new opportunities, collaborations and freelance work. Let's build something great together.",
      copyEmail: "Copy",
      copied: "Copied",
      stackBand: "Technologies I work with",
      tourHint: "Scroll to travel between planets · tap one to jump",
      tourNav: "Tour navigation",
      tourOverview: "Overview",
      tourMoonsStack: "Moons · stack",
      tourSystem: "NRD System",
      tourPlanets: "planets",
      tourMoons: "moons",
      tourOrbit: "Orbit",
      tourAu: "AU",
      welcomeKicker: "Welcome to",
      welcomeTitle: ["Nicolas'", "Universe"],
      welcomeAccent: 0,
      welcomeStart: "Start the journey",
      destination: "Destination · NRD System",
      aboutStatement: ["I turn ideas into", "products people actually use."],
      aboutNote: "3+ years building web, mobile and AI software — from fintech platforms to real-time systems.",
      capabilitiesTitle: "What I do",
      capabilities: ["Web products", "Mobile & desktop apps", "Applied AI", "Automation", "Real-time systems"],
      name: "Nicolas Rivera",
      homePlanet: "Nicolas",
      showDetails: "Details",
      hideDetails: "Hide",
    }
  },
  es: {
    nav: {
      projects: "Proyectos",
      skills: "Habilidades",
      about: "Sobre Mí",
      education: "Formación",
      contact: "Contacto",
      resume: "Currículum",
      switchToEnglish: "Switch to English",
      switchToSpanish: "Cambiar a Español"
    },
    hero: {
      title: "Hola, soy",
      role: "Desarrollador de Software",
      viewProjects: "Ver Proyectos",
      downloadCV: "Descargar CV",
      contactMe: "Contáctame",
      scrollDown: "Empieza a deslizar"
    },
    projects: {
      title: "Proyectos",
      demo: "Demo",
      code: "Código",
      video: "Video",
      codeNotAvailable: "Código No Disponible",
      error: "Este proyecto es privado o está bajo un acuerdo de confidencialidad.",
      closeButton: "Cerrar",
      imagePreview: "Vista Previa del Proyecto",
      clickToEnlarge: "Click para ampliar imagen",
      videoNotSupported: "Tu navegador no soporta la etiqueta de video.",
      scrollToExplore: "Scroll para explorar",
      readMore: "Leer Más",
      projectDetails: "Detalles del Proyecto"
    },
    about: {
      title: "Sobre Mí",
      description: "Desarrollador de software con +3 años de experiencia creando soluciones digitales innovadoras. Especializado en desarrollo web, apps móviles, automatización e IA. He modernizado plataformas financieras, desarrollado sistemas de tiempo real para divisas, implementado soluciones con IA y creado herramientas que optimizan significativamente la eficiencia operacional.",
      skillsTitle: "Mis Habilidades",
      experienceTitle: "Experiencia Profesional",
      missionReport: "Informe de misión",
      experienceDetails: [
        {
          role: "Prácticas Profesionales",
          company: "Centro Nacional de Consultoría (CNC)",
          date: "Abr 2024 - May 2025",
          responsibilities: [
            "Contribuí al mantenimiento y desarrollo de aplicaciones web usando React.js, PHP y Python (Django, FastAPI).",
            "Trabajé en un equipo multidisciplinar, colaborando con diseñadores y gerentes para entregar soluciones efectivas.",
            "Participé en el ciclo completo de desarrollo, desde la implementación de funcionalidades hasta el soporte en pruebas.",
            "Gané experiencia con AWS para el despliegue y gestión de aplicaciones."
          ]
        },
        {
          role: "Desarrollador Freelance",
          company: "Proyectos Independientes",
          date: "Ene 2024 - Presente",
          responsibilities: [
            "Creación de bots y scripts de automatización para optimizar tareas repetitivas de diversos clientes.",
            "Desarrollo de aplicaciones a medida para la manipulación avanzada de PDFs y extracción de datos.",
            "Gestión de la comunicación con clientes, levantamiento de requisitos y entrega de proyectos de principio a fin."
          ]
        },
        {
          role: "Desarrollador de Software",
          company: "ColCambios",
          date: "Oct 2022 - Nov 2023",
          responsibilities: [
            "Remodelación completa del frontend y backend de una plataforma de intercambio de divisas. Trabajé en colaboración con otro desarrollador para modernizar la interfaz y mejorar la funcionalidad del sistema.",
            "Desarrollé una aplicación móvil multiplataforma con React Native para la administración de la web.",
            "Construí un complejo sistema en tiempo real para obtener la tasa de cambio frente a diferentes divisas con alta precisión y actualizaciones en tiempo real.",
            "Manejé tareas tanto de frontend (React.js) como de backend (Node.js, Express.js) en un equipo colaborativo de dos personas."
          ]
        }
      ],
      skillCategories: {
        webFrontend: "Frontend Web",
        appDevelopment: "Desarrollo de Aplicaciones",
        backend: "Backend",
        databases: "Bases de Datos y BaaS",
        devopsPlatforms: "DevOps y Plataformas",
        softSkills: "Habilidades Blandas"
      },
      softSkillsList: [
        "Trabajo en Equipo",
        "Comunicación Asertiva",
        "Pensamiento Analítico",
        "Resolución de Problemas",
        "Aprendizaje Continuo"
      ],
      imagePreview: "Vista Previa del Proyecto",
      clickToEnlarge: "Click para ampliar imagen",
      videoNotSupported: "Tu navegador no soporta la etiqueta de video.",
      scrollToExplore: "Scroll para explorar",
      readMore: "Leer Más",
      projectDetails: "Detalles del Proyecto"
    },
    education: {
      title: "Formación Académica",
      subtitle: "Constelación de logros",
      items: [
        {
          degree: "Tecnólogo en Análisis y Desarrollo de Software",
          institution: "SENA",
          date: "2023 - 2025",
          detail: "Formación práctica en ingeniería de software orientada a análisis, implementación, pruebas y despliegue."
        },
        {
          degree: "Pregrado en Ingeniería de Sistemas",
          institution: "Universidad Nacional Abierta y a Distancia UNAD",
          date: "2024 - en curso",
          detail: "Ruta universitaria en progreso para fortalecer arquitectura, pensamiento sistémico y entrega de proyectos."
        }
      ]
    },
    contact: {
      title: "Contacto",
      name: "Nombre",
      email: "Email",
      message: "Mensaje",
      send: "Enviar Mensaje",
      namePlaceholder: "Tu Nombre",
      emailPlaceholder: "tu@email.com",
      messagePlaceholder: "Tu mensaje...",
      description: "¿Tienes un proyecto en mente? ¡Conversemos!",
      whatsappMessage: "¡Hola! Me interesa contactarte para un proyecto.",
      whatsappButton: "Contactar por WhatsApp",
      emailDescription: "O escríbeme directamente a:"
    },
    footer: {
      rights: "Todos los derechos reservados.",
      madeWith: {
        text1: "Hecho con",
        text2: "por",
        text3: "y"
      },
      builtWith: "Desarrollado con",
      technologies: "Astro, TypeScript, Three.js, Tailwind CSS, Lenis y GSAP",
      author: "Nicolas Rivera",
      backToTop: "Volver al Inicio"
    },
    common: {
      backToTop: "Volver al Inicio"
    },
    ui: {
      available: "Disponible para nuevos proyectos",
      tagline: ["Construyo productos digitales", "que funcionan", "— de la idea al despliegue."],
      scroll: "Desliza",
      projectsHeading: ["Algunos de", "mis proyectos"],
      projectsIntro: "Una selección de productos que he diseñado y construido, desde plataformas financieras hasta herramientas con IA.",
      privateCode: "Código privado",
      aboutHeading: ["Código con", "propósito"],
      aboutFacts: [
        { label: "Ubicación", value: "Colombia" },
        { label: "Enfoque", value: "Software · IA" },
        { label: "Idiomas", value: "Español · Inglés" }
      ],
      stackTitle: "Stack",
      journeyTitle: "Experiencia",
      educationHeading: ["Formación", "académica"],
      contactHeading: ["¿Tienes un proyecto", "en mente?"],
      contactIntro: "Estoy abierto a nuevas oportunidades, colaboraciones y proyectos freelance. Construyamos algo grande juntos.",
      copyEmail: "Copiar",
      copied: "Copiado",
      stackBand: "Tecnologías con las que trabajo",
      tourHint: "Desliza para viajar entre planetas · toca uno para ir directo",
      tourNav: "Navegación del recorrido",
      tourOverview: "Vista general",
      tourMoonsStack: "Lunas · stack",
      tourSystem: "Sistema NRD",
      tourPlanets: "planetas",
      tourMoons: "lunas",
      tourOrbit: "Órbita",
      tourAu: "UA",
      welcomeKicker: "Bienvenido al",
      welcomeTitle: ["Universo de", "Nicolás"],
      welcomeAccent: 1,
      welcomeStart: "Iniciar el viaje",
      destination: "Destino · Sistema NRD",
      aboutStatement: ["Convierto ideas en", "productos que la gente usa."],
      aboutNote: "Más de 3 años creando software web, móvil y con IA — de plataformas financieras a sistemas en tiempo real.",
      capabilitiesTitle: "Lo que hago",
      capabilities: ["Productos web", "Apps móviles y de escritorio", "IA aplicada", "Automatización", "Sistemas en tiempo real"],
      name: "Nicolás Rivera",
      homePlanet: "Nicolás",
      showDetails: "Detalles",
      hideDetails: "Ocultar",
    }
  }
} as const;

export default translations;
