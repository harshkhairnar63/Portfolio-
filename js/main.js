import * as THREE from 'three';

/* =========================================================
   Scene setup — dark cinematic constellation ("the graph")
   ========================================================= */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.fog = new THREE.FogExp2(0xffffff, 0.055);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 9);

/* ---------- Lights: soft, painterly rim + key ---------- */
scene.add(new THREE.AmbientLight(0xffffff, 0.9));

const keyLight = new THREE.PointLight(0xffffff, 30, 40);
keyLight.position.set(6, 4, 6);
scene.add(keyLight);

const rimLight = new THREE.PointLight(0xcccccc, 20, 40);
rimLight.position.set(-6, -3, -4);
scene.add(rimLight);

/* ---------- Core node: glossy icosahedron ---------- */
const coreGroup = new THREE.Group();
scene.add(coreGroup);

const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.4, 1),
  new THREE.MeshPhysicalMaterial({
    color: 0x111111,
    metalness: 0.85,
    roughness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.15,
    flatShading: true,
  })
);
coreGroup.add(core);

const coreWire = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.42, 1),
  new THREE.MeshBasicMaterial({ color: 0x000000, wireframe: true, transparent: true, opacity: 0.2 })
);
coreGroup.add(coreWire);

/* ---------- Constellation: node points ---------- */
const NODE_COUNT = 420;
const nodePositions = new Float32Array(NODE_COUNT * 3);
const nodeVectors = [];

for (let i = 0; i < NODE_COUNT; i++) {
  // Points on randomized spherical shells around the core
  const radius = 2.6 + Math.random() * 4.5;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  const v = new THREE.Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta),
    radius * Math.cos(phi)
  );
  nodeVectors.push(v);
  nodePositions.set([v.x, v.y, v.z], i * 3);
}

const nodesGeometry = new THREE.BufferGeometry();
nodesGeometry.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));

const nodes = new THREE.Points(
  nodesGeometry,
  new THREE.PointsMaterial({
    color: 0x1a1a1a,
    size: 0.035,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
    depthWrite: false,
  })
);

const constellation = new THREE.Group();
constellation.add(nodes);
scene.add(constellation);

/* ---------- Edges: connect nearby nodes ---------- */
const edgeVertices = [];
const MAX_DIST = 1.6;
for (let i = 0; i < NODE_COUNT; i++) {
  for (let j = i + 1; j < NODE_COUNT; j++) {
    if (nodeVectors[i].distanceTo(nodeVectors[j]) < MAX_DIST) {
      edgeVertices.push(
        nodeVectors[i].x, nodeVectors[i].y, nodeVectors[i].z,
        nodeVectors[j].x, nodeVectors[j].y, nodeVectors[j].z
      );
    }
  }
}

const edgesGeometry = new THREE.BufferGeometry();
edgesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgeVertices, 3));

const edgesMaterial = new THREE.LineBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.12,
  depthWrite: false,
});
constellation.add(new THREE.LineSegments(edgesGeometry, edgesMaterial));

/* =========================================================
   Scroll-driven camera & scene evolution (GSAP ScrollTrigger)
   ========================================================= */
gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!prefersReducedMotion) {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.2,
    },
  });

  // Hero -> Offer: push in toward the core
  tl.to(camera.position, { z: 6, y: 0.6, duration: 1 }, 0)
    .to(coreGroup.rotation, { y: Math.PI * 0.6, duration: 1 }, 0)
    // Offer -> Process: orbit sideways, constellation spreads
    .to(camera.position, { x: 2.5, z: 5, duration: 1 }, 1)
    .to(constellation.rotation, { y: Math.PI * 0.5, duration: 1 }, 1)
    .to(edgesMaterial, { opacity: 0.2, duration: 1 }, 1)
    // Process -> Work: pull back to reveal the whole network
    .to(camera.position, { x: -1.5, y: 1.5, z: 10, duration: 1 }, 2)
    .to(constellation.rotation, { y: Math.PI * 1.0, x: 0.25, duration: 1 }, 2)
    // Work -> Statement: dive through the graph
    .to(camera.position, { x: 0, y: 0, z: 4.2, duration: 1 }, 3)
    .to(coreGroup.rotation, { y: Math.PI * 1.4, x: 0.4, duration: 1 }, 3)
    .to(edgesMaterial, { opacity: 0.14, duration: 1 }, 3)
    // Statement -> CTA/Footer: settle, glow up
    .to(camera.position, { z: 7.5, y: -0.4, duration: 1 }, 4)
    .to(constellation.rotation, { y: Math.PI * 1.5, duration: 1 }, 4)
    .to(keyLight, { intensity: 45, duration: 1 }, 4);
}

/* ---------- Section reveals ---------- */
document.querySelectorAll('.section').forEach((section) => {
  const targets = section.querySelectorAll('.reveal');
  if (!targets.length) return;
  gsap.to(targets, {
    opacity: 1,
    y: 0,
    duration: 1,
    ease: 'power3.out',
    stagger: 0.12,
    scrollTrigger: { trigger: section, start: 'top 65%' },
  });
});

/* ---------- Side dot nav: active section ---------- */
const dots = document.querySelectorAll('.sidenav [data-dot]');
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.dataset.section;
      dots.forEach((dot) => dot.classList.toggle('is-active', dot.dataset.dot === id));
    });
  },
  { threshold: 0.5 }
);
document.querySelectorAll('[data-section]').forEach((s) => sectionObserver.observe(s));

/* ---------- Live scroll progress % ---------- */
const progressEl = document.getElementById('progress');
window.addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const pct = max > 0 ? Math.round((window.scrollY / max) * 100) : 0;
  progressEl.textContent = `${pct}%`;
}, { passive: true });

/* ---------- Cursor parallax ---------- */
const pointer = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
});

/* ---------- Render loop ---------- */
const clock = new THREE.Clock();

function animate() {
  const t = clock.getElapsedTime();

  // Idle drift
  core.rotation.x = t * 0.08;
  core.rotation.z = t * 0.05;
  coreWire.rotation.copy(core.rotation);
  constellation.rotation.z = t * 0.015;

  // Gentle breathing on the core
  const breathe = 1 + Math.sin(t * 0.8) * 0.02;
  core.scale.setScalar(breathe);

  // Cursor-reactive parallax (lerped for softness)
  if (!prefersReducedMotion) {
    coreGroup.position.x += (pointer.x * 0.35 - coreGroup.position.x) * 0.04;
    coreGroup.position.y += (-pointer.y * 0.25 - coreGroup.position.y) * 0.04;
  }

  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

/* ---------- Resize ---------- */
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* =========================================================
   Project detail modal
   ========================================================= */
const PROJECTS = {
  lumoro: {
    label: 'AI Assistant \u00b7 Personal Project',
    title: 'Lumoro \u2014 AI-Powered Agentic Chatbot',
    body: `
      <p>A production-ready AI assistant delivering intelligent conversational experiences with persistent memory, real-time tool integration and agentic workflow orchestration.</p>
      <h4>Highlights</h4>
      <ul>
        <li>Scalable stateful architecture with SQLite checkpointing for multi-thread conversation history</li>
        <li>External tools wired in: internet search, weather information and dynamic API interactions</li>
        <li>Conditional workflows, tool calling and response streaming for fluid reasoning</li>
        <li>LangSmith observability for debugging and application monitoring</li>
        <li>Architected for expansion: RAG, Model Context Protocol (MCP), GitHub integration, multi-agent collaboration</li>
      </ul>
      <h4>Stack</h4>
      <div class="modal__tags"><span>Python</span><span>LangGraph</span><span>LangChain</span><span>Groq LLMs</span><span>Streamlit</span><span>SQLite</span><span>LangSmith</span></div>`,
  },
  livestock: {
    label: 'Computer Vision \u00b7 Machine Learning',
    title: 'Indian Livestock Breed Classifier',
    body: `
      <p>An AI-driven classification system identifying Indian cattle and buffalo breeds to support automated livestock management, using specialized image processing to isolate physiological features from complex photographic data.</p>
      <h4>Highlights</h4>
      <ul>
        <li>Optimized data normalization with Discrete Cosine Transform (DCT) and Histogram Equalization, improving classification accuracy in initial testing</li>
        <li>Morphological operations and region-growing segmentation to precisely isolate breed-specific features</li>
        <li>Demonstrates end-to-end proficiency in machine learning and computer vision pipelines</li>
      </ul>
      <h4>Stack</h4>
      <div class="modal__tags"><span>Python</span><span>OpenCV</span><span>Image Processing</span><span>DCT</span><span>Segmentation</span><span>Machine Learning</span></div>`,
  },
  edge: {
    label: 'Publication \u00b7 Research',
    title: 'Edge Computing & Modern Operating Systems',
    body: `
      <p>Authored \u201cA Review of Edge Computing and the Evolution of Modern Operating Systems\u201d \u2014 a literature review analyzing the industry shift from cloud-centric to decentralized edge architectures.</p>
      <h4>Highlights</h4>
      <ul>
        <li>Synthesized findings from 80+ scholarly sources</li>
        <li>Mapped the evolution of operating systems in response to edge workloads</li>
        <li>Identified future industry trends and vulnerabilities in decentralized computing</li>
      </ul>
      <h4>Focus areas</h4>
      <div class="modal__tags"><span>Edge Computing</span><span>Operating Systems</span><span>Distributed Systems</span><span>Literature Review</span></div>`,
  },
};

const modal = document.getElementById('project-modal');
const modalLabel = modal.querySelector('.modal__label');
const modalTitle = modal.querySelector('.modal__title');
const modalBody = modal.querySelector('.modal__body');
let lastFocused = null;

function openModal(key) {
  const data = PROJECTS[key];
  if (!data) return;
  lastFocused = document.activeElement;
  modalLabel.textContent = data.label;
  modalTitle.textContent = data.title;
  modalBody.innerHTML = data.body;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  modal.querySelector('.modal__close').focus();
}

function closeModal() {
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  if (lastFocused) lastFocused.focus();
}

document.querySelectorAll('[data-project]').forEach((card) => {
  card.addEventListener('click', () => openModal(card.dataset.project));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openModal(card.dataset.project);
    }
  });
});

modal.querySelectorAll('[data-modal-close]').forEach((el) => el.addEventListener('click', closeModal));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
});

/* =========================================================
   Resume download — PDF generated client-side with jsPDF
   ========================================================= */
function downloadResume() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 48;
  let y = 60;

  const wrap = (text, size, style, gap) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, W - M * 2);
    if (y + lines.length * (size + 3) > 800) { doc.addPage(); y = 60; }
    doc.text(lines, M, y);
    y += lines.length * (size + 3) + gap;
  };

  const heading = (title) => {
    if (y > 760) { doc.addPage(); y = 60; }
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(title, M, y);
    doc.setDrawColor(0);
    doc.setLineWidth(0.7);
    doc.line(M, y + 5, W - M, y + 5);
    y += 22;
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('Harshwardhan Rahul Khairnar', M, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text('Agentic AI Engineer  |  B.Tech Computer Engineering  |  Date of Birth: 01-01-2005', M, y);
  doc.setTextColor(0);
  y += 10;

  heading('EDUCATION');
  wrap('B.Tech in Computer Engineering - MPSTME, NMIMS University (2024-2027) - CGPA: 2.74', 10, 'normal', 4);
  wrap('Diploma - K.K. Wagh Polytechnic (2021-2024) - MSBTE: 84.5%', 10, 'normal', 4);
  wrap('New English School Kanisht Mahavidyalay (2021) - SEMI: 87.9', 10, 'normal', 4);

  heading('PROJECTS');
  wrap('Lumoro Assistant - AI-Powered Agentic Chatbot', 11, 'bold', 2);
  wrap('Production-ready AI assistant using Python, LangGraph, LangChain, Groq LLMs and Streamlit with persistent memory, real-time tool integration and agentic workflow orchestration. Scalable stateful architecture with SQLite checkpointing for multi-thread conversation history; integrated tools for internet search, weather and dynamic APIs. Conditional workflows, tool calling, response streaming and LangSmith observability; architected for RAG, Model Context Protocol (MCP), GitHub integration and multi-agent collaboration.', 10, 'normal', 8);
  wrap('Indian Livestock Breed Classifier', 11, 'bold', 2);
  wrap('AI-driven classification system for Indian cattle and buffalo breeds supporting automated livestock management. Optimized data normalization with Discrete Cosine Transform (DCT) and Histogram Equalization, improving classification accuracy; applied morphological operations and region-growing segmentation to isolate breed-specific features.', 10, 'normal', 4);

  heading('INTERNSHIP');
  wrap('R3 Systems - Web Application Development (Java) | June 2023 - July 2023', 11, 'bold', 2);
  wrap('Industrial training and internship covering development and deployment of web applications with Core Java, Servlets, JSP and JDBC; implemented front-end and back-end functionality, applying OOP concepts, database connectivity and debugging.', 10, 'normal', 4);

  heading('CERTIFICATIONS & PUBLICATIONS');
  wrap('Certification: Selected for and attended a Web Programming Workshop hosted by IIT, covering industry-standard practices for scalable web architecture and responsive design.', 10, 'normal', 4);
  wrap('Publication: A Review of Edge Computing and the Evolution of Modern Operating Systems - literature review of 80+ sources analyzing the shift from cloud-centric to decentralized Edge Computing architectures.', 10, 'normal', 4);

  heading('CORE SKILLS');
  wrap('Programming Languages: Java, Python, SQL', 10, 'normal', 4);
  wrap('Tools: Android Studio, Framer, Figma, Git/GitHub', 10, 'normal', 4);
  wrap('Libraries & AI Frameworks: OpenCV, Pandas, FastAPI, Django, Streamlit, Pydantic, LangGraph, LangChain, LangSmith', 10, 'normal', 4);
  wrap('Generative AI & LLMs: Agentic AI, RAG, Prompt Engineering, Tool Calling, Multi-Agent Systems, Model Context Protocol (MCP)', 10, 'normal', 4);
  wrap('Soft Skills: Project Ownership, Critical Thinking, Technical Communication & Documentation', 10, 'normal', 4);

  doc.save('Harshwardhan_Khairnar_Resume.pdf');
}

document.querySelectorAll('.resume-download').forEach((btn) => btn.addEventListener('click', downloadResume));
