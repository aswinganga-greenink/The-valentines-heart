let scene, camera, renderer, heart, floor, fillLight;
let loaderScene, loaderCamera, loaderRenderer, loaderHeart;
let isDragging = false;
let previousPointerPosition = { x: 0, y: 0 };
let targetRotationY = 0;
let targetRotationX = 0;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-1, -1);
let isHovering = false;
let pulseFactor = 0; 

const heartState = {
    scale: 0.4,
    squash: 1,
    stretch: 1
};

let totalSpin = 0;
const SPIN_THRESHOLD = 35; 
let exploded = false;
let particles;
const particleCount = 1200; 
let isTransitioning = false;

const themes = [
    { name: 'Red', heart: 0xff0022, emissive: 0x220000, bg: 'radial-gradient(circle, #2c0005 0%, #000000 100%)', msg: "You are the beat of my heart", finalMsg: "I love you infinitely! ❤️" },
    { name: 'Pink', heart: 0xff66aa, emissive: 0x330011, bg: 'radial-gradient(circle, #3a001a 0%, #000000 100%)', msg: "Every moment with you is a dream", finalMsg: "You're my forever Valentine! 💕" },
    { name: 'Purple', heart: 0xaa33ff, emissive: 0x110033, bg: 'radial-gradient(circle, #1a003a 0%, #000000 100%)', msg: "You're my magic and my muse", finalMsg: "My heart belongs to you! 💜" },
    { name: 'Gold', heart: 0xffcc33, emissive: 0x332200, bg: 'radial-gradient(circle, #3a2a00 0%, #000000 100%)', msg: "You are my most precious treasure", finalMsg: "You're worth more than gold! ✨" },
    { name: 'Teal', heart: 0x33ffcc, emissive: 0x003322, bg: 'radial-gradient(circle, #003a3a 0%, #000000 100%)', msg: "You bring peace to my soul", finalMsg: "Deeply in love with you! 🌊" }
];
let currentThemeIndex = 0;

const container = document.getElementById('canvas-container');

// --- UTILITIES ---
function getResponsiveScale() {
    return window.innerWidth < 768 ? 0.3 : 0.4;
}

function createHeartGeometry() {
    const heartShape = new THREE.Shape();
    heartShape.moveTo(5, 5);
    heartShape.bezierCurveTo(5, 5, 4, 0, 0, 0);
    heartShape.bezierCurveTo(-6, 0, -6, 7, -6, 7);
    heartShape.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
    heartShape.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
    heartShape.bezierCurveTo(16, 7, 16, 0, 10, 0);
    heartShape.bezierCurveTo(7, 0, 5, 5, 5, 5);

    const extrudeSettings = { depth: 2, bevelEnabled: true, bevelSegments: 20, steps: 2, bevelSize: 1, bevelThickness: 1 };
    const geometry = new THREE.ExtrudeGeometry(heartShape, extrudeSettings);
    geometry.center();
    geometry.rotateZ(Math.PI);
    return geometry;
}

// --- CORE INITIALIZATION ---
function initLoader() {
    const loaderContainer = document.getElementById('loader-canvas-container');
    loaderScene = new THREE.Scene();
    loaderCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    loaderCamera.position.z = 30;

    loaderRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    loaderRenderer.setSize(150, 150);
    loaderContainer.appendChild(loaderRenderer.domElement);

    const light = new THREE.PointLight(0xffffff, 1.5);
    light.position.set(10, 10, 20);
    loaderScene.add(light);
    loaderScene.add(new THREE.AmbientLight(0xffffff, 0.5));

    const geometry = createHeartGeometry();
    const material = new THREE.MeshPhongMaterial({ color: 0xff0022, shininess: 100 });
    loaderHeart = new THREE.Mesh(geometry, material);
    loaderScene.add(loaderHeart);
}

function init() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 15;
    camera.position.y = 2;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const mainLight = new THREE.SpotLight(0xffffff, 1.5);
    mainLight.position.set(10, 20, 10);
    mainLight.castShadow = true;
    scene.add(mainLight);

    fillLight = new THREE.PointLight(themes[0].heart, 1.2);
    fillLight.position.set(-10, -5, 5);
    scene.add(fillLight);

    const geometry = createHeartGeometry();
    const material = new THREE.MeshPhongMaterial({
        color: themes[0].heart,
        shininess: 100,
        specular: 0xffaaaa,
        emissive: themes[0].emissive
    });

    const initialScale = getResponsiveScale();
    heartState.scale = initialScale;

    heart = new THREE.Mesh(geometry, material);
    heart.castShadow = true;
    heart.scale.set(initialScale, initialScale, initialScale);
    scene.add(heart);

    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.3 });
    floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -6;
    floor.receiveShadow = true;
    scene.add(floor);

    // Listeners
    window.addEventListener('resize', onWindowResize, false);
    window.addEventListener('pointerdown', onPointerDown, false);
    window.addEventListener('pointermove', onPointerMove, false);
    window.addEventListener('pointerup', onPointerUp, false);
    document.getElementById('nextBtn').addEventListener('click', () => changeTheme(1));
    document.getElementById('prevBtn').addEventListener('click', () => changeTheme(-1));
}

// --- ANIMATION & TRANSITION LOGIC ---
function revealSite() {
    const loader = document.getElementById('loading-screen');
    const canvas = document.getElementById('canvas-container');
    const navBtns = document.querySelectorAll('.nav-btn');

    loader.style.opacity = '0';
    setTimeout(() => {
        loader.style.visibility = 'hidden';
        canvas.classList.add('visible');
        navBtns.forEach(btn => btn.classList.add('visible'));

        anime({
            targets: '#instruction',
            opacity: [0, 0.7],
            translateY: [250, 200], 
            duration: 2000,
            easing: 'easeOutExpo',
            delay: 200
        });
        loaderHeart = null; 
    }, 1000);
}

function changeTheme(dir) {
    if (exploded || isTransitioning) return;
    isTransitioning = true;
    const textEl = document.getElementById('instruction');
    anime({ targets: textEl, opacity: 0, duration: 500, easing: 'easeInQuad' });

    anime({
        targets: heart.position,
        x: -40 * dir,
        duration: 900,
        easing: 'easeInOutQuint',
        complete: () => {
            currentThemeIndex = (currentThemeIndex + dir + themes.length) % themes.length;
            const theme = themes[currentThemeIndex];
            heart.material.color.setHex(theme.heart);
            heart.material.emissive.setHex(theme.emissive);
            fillLight.color.setHex(theme.heart);
            document.body.style.background = theme.bg;
            heart.position.x = 40 * dir;
            targetRotationY = 0; targetRotationX = 0;
            heart.rotation.y = dir * 5;
            textEl.innerHTML = theme.msg;
            anime({ targets: textEl, opacity: 0.7, duration: 800, easing: 'easeOutQuad' });
            anime({ targets: heart.position, x: 0, duration: 1100, easing: 'easeOutQuint', complete: () => { isTransitioning = false; } });
            anime({ targets: heart.rotation, y: 0, duration: 1100, easing: 'easeOutQuint' });
        }
    });
    anime({ targets: heart.rotation, y: heart.rotation.y + (Math.PI * 2 * dir), duration: 900, easing: 'easeInOutQuint' });
}

function createSparkles() {
    const pGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const themeColor = new THREE.Color(themes[currentThemeIndex].heart);

    for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = heart.position.x;
        positions[i * 3 + 1] = heart.position.y;
        positions[i * 3 + 2] = heart.position.z;
        const theta = Math.random() * Math.PI * 2, phi = Math.acos((Math.random() * 2) - 1), speed = 0.2 + Math.random() * 0.5;
        velocities[i * 3] = speed * Math.sin(phi) * Math.cos(theta);
        velocities[i * 3 + 1] = speed * Math.sin(phi) * Math.sin(theta);
        velocities[i * 3 + 2] = speed * Math.cos(phi);
        colors[i * 3] = Math.max(0, Math.min(1, themeColor.r + (Math.random() - 0.5) * 0.2));
        colors[i * 3 + 1] = Math.max(0, Math.min(1, themeColor.g + (Math.random() - 0.5) * 0.2));
        colors[i * 3 + 2] = Math.max(0, Math.min(1, themeColor.b + (Math.random() - 0.5) * 0.2));
        sizes[i] = Math.random() * 12.0 + 4.0;
    }

    pGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const pMaterial = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 1.0 } },
        vertexShader: `attribute float size; attribute vec3 color; varying vec3 vColor; void main() { vColor = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * (25.0 / -mvPosition.z); gl_Position = projectionMatrix * mvPosition; }`,
        fragmentShader: `varying vec3 vColor; uniform float uOpacity; void main() { vec2 uv = gl_PointCoord * 2.0 - 1.0; uv.y = -uv.y + 0.2; float x = uv.x * 1.3, y = uv.y * 1.3; if ((x*x + y*y - 1.0)*(x*x + y*y - 1.0)*(x*x + y*y - 1.0) - x*x*y*y*y < 0.0) { float glow = smoothstep(1.0, 0.0, length(uv)); gl_FragColor = vec4(vColor, uOpacity * (0.6 + 0.4 * glow)); } else discard; }`,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });

    particles = new THREE.Points(pGeometry, pMaterial);
    particles.userData.velocities = velocities;
    scene.add(particles);
}

function triggerExplosion() {
    if (exploded) return;
    exploded = true;
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.add('hidden-nav'));
    createSparkles();
    heart.visible = false;
    
    const textEl = document.getElementById('instruction');
    const theme = themes[currentThemeIndex];
    
    anime({
        targets: textEl, opacity: 0, translateY: 180, duration: 600, easing: 'easeInQuad',
        complete: () => {
            const charArray = Array.from(theme.finalMsg);
            textEl.innerHTML = `<span class="final-msg-container">${charArray.map(c => `<span class='letter'>${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</span>`;
            textEl.style.fontSize = "clamp(1.2rem, 8vw, 2.2rem)"; textEl.style.fontWeight = "500"; textEl.style.opacity = "1"; textEl.style.transform = "translateY(0)"; 

            anime.timeline({ loop: false })
            .add({ targets: '.letter', translateY: [100, 0], opacity: [0, 1], rotateX: [-90, 0], scale: [0, 1], easing: "easeOutElastic(1, .6)", duration: 2000, delay: (el, i) => 40 * i })
            .add({ targets: '.letter', scale: [1, 1.1, 1], easing: "easeInOutSine", duration: 1000, delay: (el, i) => 100 * i, loop: true }, "-=1000");
        }
    });
}

// --- INTERACTION HANDLERS ---
function onPointerDown(event) {
    if (isTransitioning || exploded) return;
    isDragging = true;
    previousPointerPosition = { x: event.clientX, y: event.clientY };
    anime({ targets: heartState, squash: 0.8, stretch: 1.2, duration: 300, easing: 'easeOutQuad' });
}

function onPointerMove(event) {
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const clientY = event.touches ? event.touches[0].clientY : event.clientY;
    pointer.x = (clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(clientY / window.innerHeight) * 2 + 1;

    if (isDragging && heart && !exploded && !isTransitioning) {
        const deltaMove = { x: clientX - previousPointerPosition.x, y: clientY - previousPointerPosition.y };
        targetRotationY += deltaMove.x * 0.01;
        targetRotationX += deltaMove.y * 0.01;
        totalSpin += Math.abs(deltaMove.x * 0.01) + Math.abs(deltaMove.y * 0.01);
        if (totalSpin > SPIN_THRESHOLD) triggerExplosion();
        previousPointerPosition = { x: clientX, y: clientY };
        
        const velocity = Math.min(Math.sqrt(deltaMove.x**2 + deltaMove.y**2) * 0.01, 0.5);
        anime({ targets: heartState, stretch: 1 + velocity, squash: 1 - velocity, duration: 100, easing: 'easeOutQuad' });
    }
}

function onPointerUp() { 
    isDragging = false; 
    if (!exploded) anime({ targets: heartState, squash: 1, stretch: 1, duration: 1000, easing: 'easeOutElastic(1, .5)' });
}

function onWindowResize() { 
    camera.aspect = window.innerWidth / window.innerHeight; 
    camera.updateProjectionMatrix(); 
    renderer.setSize(window.innerWidth, window.innerHeight); 
    heartState.scale = getResponsiveScale();
}

// --- MAIN RENDER LOOP ---
function animate() {
    requestAnimationFrame(animate);
    if (loaderHeart) {
        loaderHeart.rotation.y += 0.03;
        loaderRenderer.render(loaderScene, loaderCamera);
    }
    if (heart && !exploded) {
        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObject(heart);
        const nowHovering = intersects.length > 0;
        
        if (nowHovering && !isHovering) anime({ targets: heartState, scale: getResponsiveScale() * 1.1, duration: 400, easing: 'easeOutBack' });
        else if (!nowHovering && isHovering) anime({ targets: heartState, scale: getResponsiveScale(), duration: 400, easing: 'easeOutBack' });
        isHovering = nowHovering;

        pulseFactor += ((isHovering ? 1 : 0) - pulseFactor) * 0.1;
        if (!isTransitioning) {
            heart.rotation.y += (targetRotationY - heart.rotation.y) * 0.1;
            heart.rotation.x += (targetRotationX - heart.rotation.x) * 0.1;
            heart.position.y = Math.sin(Date.now() * 0.002) * 0.5;
            const heartBeat = Math.sin(Date.now() * 0.006) * 0.03 * pulseFactor;
            heart.scale.x = (heartState.scale + heartBeat) * heartState.stretch;
            heart.scale.y = (heartState.scale + heartBeat) * heartState.squash;
            heart.scale.z = heartState.scale + heartBeat;
        }
    }
    if (exploded && particles) {
        const pos = particles.geometry.attributes.position.array;
        const vels = particles.userData.velocities;
        for (let i = 0; i < particleCount; i++) {
            pos[i*3] += vels[i*3]; pos[i*3+1] += vels[i*3+1]; pos[i*3+2] += vels[i*3+2];
            vels[i*3] *= 0.985; vels[i*3+1] *= 0.985; vels[i*3+2] *= 0.985; vels[i*3+1] -= 0.0008; 
        }
        particles.geometry.attributes.position.needsUpdate = true;
        particles.material.uniforms.uOpacity.value *= 0.998;
    }
    renderer.render(scene, camera);
}

// --- START ---
window.onload = function() { 
    initLoader();
    init(); 
    animate(); 
    setTimeout(revealSite, 3000);
};