export type ProjectSection = {
  id: string;
  title: string;
  body: string[];
};

export type ProjectShot = {
  label: string;
  description: string;
  media?: ProjectMedia;
};

export type ProjectMedia = {
  src: string;
  alt: string;
  format?: 'image' | 'gif';
  fit?: 'cover' | 'contain';
};

export type PortfolioProject = {
  slug: string;
  group: string;
  title: string;
  date: string;
  href: string;
  linkLabel?: string;
  visitBody?: string;
  summary: string;
  intro: string;
  previewImage?: ProjectMedia;
  sections: ProjectSection[];
  shots: ProjectShot[];
};

export const projectGroups = ['apps'];

export const projects: PortfolioProject[] = [
  {
    slug: 'tresde',
    group: 'apps',
    title: 'Tresdé',
    date: '2026',
    href: 'https://github.com/txnioh/tresde/tree/codex/tresde-studio',
    linkLabel: 'View source on GitHub',
    visitBody:
      'Tresdé currently runs as a local editor. The working branch and source are available on GitHub.',
    summary:
      'A local 3D storytelling editor that turns GLB models into camera-led, scroll-driven web experiences.',
    intro:
      'Tresdé brings scene direction, camera choreography, texture repair, and a timeline into one browser workspace. The idea is to shape a 3D model into a paced visual story without jumping between specialist tools.',
    previewImage: {
      src: '/projects-img/project-tresde-studio.png',
      alt: 'Tresdé editor with a 3D model, scene controls, and a shot timeline.',
      fit: 'contain',
    },
    sections: [
      {
        id: 'overview',
        title: 'Overview',
        body: [
          'The editor accepts a GLB and places it inside a focused directing workspace. Scene, look, and camera controls stay close to the model, so visual decisions remain immediate.',
          'Projects and the last imported model are stored in the browser, while the art direction and timeline can be exported as JSON.',
        ],
      },
      {
        id: 'direction',
        title: 'Direction',
        body: [
          'Each shot stores its camera position, target, lens, depth of field, hold time, transition, and easing. Shots can be reordered, duplicated, and played as one continuous sequence.',
          'A dedicated preview turns that sequence into a scroll-driven experience, connecting editorial copy with the movement of the 3D camera.',
        ],
      },
      {
        id: 'implementation',
        title: 'Implementation',
        body: [
          'Tresdé is built with React, TypeScript, Vite, Three.js, React Three Fiber, Drei, and post-processing effects.',
          'The camera system interpolates position, target, and optics between shots, with focal lengths from 18 to 135 mm and focus modes for the shot target, a selected 3D point, or a manual distance.',
        ],
      },
    ],
    shots: [
      {
        label: 'Directing workspace',
        description: 'Model viewport, scene controls, and shot timeline in one editor.',
        media: {
          src: '/projects-img/project-tresde-studio.png',
          alt: 'Full Tresdé directing workspace with a 3D figure and timeline.',
          fit: 'contain',
        },
      },
      {
        label: 'Camera study',
        description: 'A close composition testing lens, focus, and depth of field.',
        media: {
          src: '/projects-img/project-tresde-camera.png',
          alt: 'Close 3D portrait rendered inside Tresdé.',
          fit: 'contain',
        },
      },
      {
        label: 'Story output',
        description: 'A directed 3D scene presented as a visual web experience.',
        media: {
          src: '/projects-img/project-tresde-story.png',
          alt: 'Purple 3D figure moving through a green wireframe landscape.',
          fit: 'contain',
        },
      },
    ],
  },
  {
    slug: 'txnios',
    group: 'apps',
    title: 'txniOS',
    date: '2026',
    href: 'https://os.txnio.com',
    summary:
      'A browser-based desktop inspired by classic Mac OS, built as a place to open windows, explore projects, and play with interface nostalgia.',
    intro:
      'txniOS is the project that turns the portfolio into an operating-system-like space instead of a normal page. It keeps projects, contact, settings, music, and small experiments inside a desktop metaphor.',
    previewImage: {
      src: '/projects-img/project-txnios-main.webp',
      alt: 'txniOS desktop with Finder and iPod windows open.',
    },
    sections: [
      {
        id: 'overview',
        title: 'Overview',
        body: [
          'The interface starts as a familiar desktop: windows, icons, a dock, settings, and small pieces of state that make it feel alive.',
          'The goal is not to copy an old OS perfectly, but to use that language as a way to make portfolio navigation feel exploratory.',
        ],
      },
      {
        id: 'interaction',
        title: 'Interaction',
        body: [
          'Windows can be opened, moved, and used as containers for project content. The visual details are intentionally small: pixel edges, icon states, wallpaper changes, and audio controls.',
          'Those interactions make the project feel more like a place than a collection of links.',
        ],
      },
      {
        id: 'implementation',
        title: 'Implementation',
        body: [
          'The system is built with React and Next.js, with local state driving the window system and supporting components.',
          'The important implementation constraint is keeping the playful shell responsive enough that it still works as a portfolio.',
        ],
      },
    ],
    shots: [
      {
        label: 'Desktop overview',
        description: 'Main desktop state with open project entry points.',
        media: {
          src: '/projects-img/project-txnios-main.webp',
          alt: 'txniOS desktop overview with application windows and dock.',
        },
      },
      {
        label: 'Window movement',
        description: 'Animated capture of a window being moved across the desktop.',
        media: {
          src: '/projects-img/project-txnios-window-movement.gif',
          alt: 'Animated txniOS window movement capture.',
          format: 'gif',
        },
      },
      { label: 'Settings state', description: 'Wallpaper, controls, or system-style preferences.' },
    ],
  },
  {
    slug: 'minder',
    group: 'apps',
    title: 'Minder',
    date: '2025',
    href: 'https://minder-txnio.vercel.app/',
    summary:
      'A small product for uploading images, comments, and projects with authentication and persistent data.',
    intro:
      'Minder is a practical app experiment around saving visual material, adding context, and keeping project entries organized.',
    previewImage: {
      src: '/projects-img/project-minder-main.gif',
      alt: 'Animated Minder walkthrough showing the app interface in use.',
      format: 'gif',
    },
    sections: [
      {
        id: 'overview',
        title: 'Overview',
        body: [
          'The app is centered on publishing and organizing visual entries rather than presenting a marketing surface.',
          'It combines authentication, uploads, project data, and comments into a compact workflow.',
        ],
      },
      {
        id: 'flow',
        title: 'Flow',
        body: [
          'A signed-in user can create entries, attach images, and review the resulting project feed.',
          'The useful part is the connection between input, storage, and a clean display state.',
        ],
      },
      {
        id: 'implementation',
        title: 'Implementation',
        body: [
          'The project uses React, TypeScript, Next.js, Firebase, and Google authentication.',
          'The main challenge is keeping the upload and auth states clear enough that the app does not feel fragile.',
        ],
      },
    ],
    shots: [
      {
        label: 'Landing screen',
        description: 'Initial Minder entry point with login, sign up, and exploration paths.',
        media: {
          src: '/projects-img/project-minder-home.png',
          alt: 'Minder landing screen with login, sign up, and explore minds actions.',
        },
      },
      {
        label: 'Explore feed',
        description: 'Public feed view for browsing shared minds and visual posts.',
        media: {
          src: '/projects-img/project-minder-feed.png',
          alt: 'Minder explore feed showing shared entries and interaction controls.',
        },
      },
    ],
  },
];

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}
