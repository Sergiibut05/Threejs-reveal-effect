import * as THREE from 'three'
import GUI from 'lil-gui'
import testVertexShader from './shaders/test/vertex.glsl'
import testFragmentShader from './shaders/test/fragment.glsl'

/**
 * Base
 */
// Debug (hidden by default - press 'H' to toggle)
const gui = new GUI()


// Canvas
const canvas = document.querySelector('canvas.webgl')

// Scene
const scene = new THREE.Scene()

/**
 * Textures
 */
const textureLoader = new THREE.TextureLoader()
const image1 = textureLoader.load('/image1.png')
const image2 = textureLoader.load('/image2.png')

// Trail texture (canvas-based mask that will decay over time)
const trailCanvas = document.createElement('canvas')
const trailSize = 2048 // Even higher resolution for professional quality
trailCanvas.width = trailSize
trailCanvas.height = trailSize
const trailCtx = trailCanvas.getContext('2d', { willReadFrequently: false })
trailCtx.fillStyle = 'black'
trailCtx.fillRect(0, 0, trailSize, trailSize)

const trailTexture = new THREE.CanvasTexture(trailCanvas)
trailTexture.minFilter = THREE.LinearFilter
trailTexture.magFilter = THREE.LinearFilter
trailTexture.generateMipmaps = false

// Particle system for trails
const particles = []

/**
 * Sizes
 */
const sizes = {
    width: window.innerWidth,
    height: window.innerHeight
}

/**
 * Geometry & Material
 */
let geometry = new THREE.PlaneGeometry(2, 2)

const material = new THREE.ShaderMaterial({
    vertexShader: testVertexShader,
    fragmentShader: testFragmentShader,
    uniforms: {
        uImage1: { value: image1 },
        uImage2: { value: image2 },
        uTrail: { value: trailTexture }
    }
})

// Mesh
const mesh = new THREE.Mesh(geometry, material)
scene.add(mesh)

// Update plane size to cover screen while maintaining aspect ratio
const updatePlaneSize = () =>
{
    const aspect = sizes.width / sizes.height
    if (aspect > 1)
    {
        mesh.scale.set(aspect, 1, 1)
    }
    else
    {
        mesh.scale.set(1, 1 / aspect, 1)
    }
}
updatePlaneSize()

window.addEventListener('resize', () =>
{
    // Update sizes
    sizes.width = window.innerWidth
    sizes.height = window.innerHeight

    // Update camera
    camera.left = -sizes.width / sizes.height
    camera.right = sizes.width / sizes.height
    camera.updateProjectionMatrix()

    // Update renderer
    renderer.setSize(sizes.width, sizes.height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    
    // Update plane size
    updatePlaneSize()
})

/**
 * Camera
 */
const aspect = sizes.width / sizes.height
const camera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, 0.1, 10)
camera.position.z = 1
scene.add(camera)

/**
 * Renderer
 */
const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true
})
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

/**
 * Mouse tracking
 */
const mouse = new THREE.Vector2(-10, -10)
const previousMouse = new THREE.Vector2(-10, -10)
let mouseVelocity = 0
let lastMoveTime = 0
let isMoving = false

window.addEventListener('mousemove', (event) =>
{
    previousMouse.copy(mouse)
    const newX = (event.clientX / sizes.width)
    const newY = (event.clientY / sizes.height)
    
    // Calculate velocity for dynamic brush size
    const dx = newX - mouse.x
    const dy = newY - mouse.y
    mouseVelocity = Math.sqrt(dx * dx + dy * dy) * 100
    
    mouse.x = newX
    mouse.y = newY
    
    lastMoveTime = Date.now()
    isMoving = true
})

/**
 * Trail settings
 */
const trailSettings = {
    baseSize: 120,
    shrinkSpeed: 0.985, // Slower shrinking like condensation
    minSize: 2,
    particleDensity: 3,
    autoParticleInterval: 2000,
    autoParticleSize: 80,
    movementDelay: 50,
    distortionAmount: 0.3 // For organic, irregular edges
}

// Add GUI controls
gui.add(trailSettings, 'baseSize', 50, 300, 1).name('Base Size')
gui.add(trailSettings, 'shrinkSpeed', 0.95, 0.995, 0.001).name('Shrink Speed')
gui.add(trailSettings, 'particleDensity', 1, 10, 1).name('Particle Density')
gui.add(trailSettings, 'autoParticleInterval', 500, 5000, 100).name('Auto Interval (ms)')
gui.add(trailSettings, 'distortionAmount', 0, 1, 0.05).name('Edge Distortion')

/**
 * Particle class for trail system with organic condensation effect
 */
class TrailParticle {
    constructor(x, y, initialSize, lifetime = 1.0) {
        this.x = x
        this.y = y
        this.size = initialSize
        this.initialSize = initialSize
        this.lifetime = lifetime
        this.alpha = 1.0
        this.time = 0
        // Random noise offsets for organic shape
        this.noiseOffsets = []
        const segments = 12
        for (let i = 0; i < segments; i++) {
            this.noiseOffsets.push({
                angle: (i / segments) * Math.PI * 2,
                noise: Math.random() * Math.PI * 2,
                speed: 0.5 + Math.random() * 1.5
            })
        }
    }
    
    update() {
        // Slower shrinking like condensation evaporating
        this.size *= trailSettings.shrinkSpeed
        this.lifetime -= 0.005 // Slower lifetime decay
        this.alpha = Math.max(0, Math.min(1, this.lifetime))
        this.time += 0.03
        
        return this.size > trailSettings.minSize && this.lifetime > 0
    }
    
    draw(ctx) {
        ctx.save()
        
        // Create organic, irregular shape like condensation
        ctx.beginPath()
        
        const segments = this.noiseOffsets.length
        for (let i = 0; i <= segments; i++) {
            const offset = this.noiseOffsets[i % segments]
            const angle = offset.angle
            
            // Organic distortion using sine waves
            const distortion = Math.sin(this.time * offset.speed + offset.noise) * 
                             trailSettings.distortionAmount * this.size
            
            const radius = this.size + distortion
            const x = this.x + Math.cos(angle) * radius
            const y = this.y + Math.sin(angle) * radius
            
            if (i === 0) {
                ctx.moveTo(x, y)
            } else {
                // Use quadratic curves for smoother organic edges
                const prevOffset = this.noiseOffsets[(i - 1) % segments]
                const prevAngle = prevOffset.angle
                const prevDistortion = Math.sin(this.time * prevOffset.speed + prevOffset.noise) * 
                                     trailSettings.distortionAmount * this.size
                const prevRadius = this.size + prevDistortion
                
                const cpAngle = (angle + prevAngle) / 2
                const cpRadius = (radius + prevRadius) / 2
                const cpX = this.x + Math.cos(cpAngle) * cpRadius
                const cpY = this.y + Math.sin(cpAngle) * cpRadius
                
                ctx.quadraticCurveTo(cpX, cpY, x, y)
            }
        }
        
        ctx.closePath()
        
        // Create gradient for soft edges
        const gradient = ctx.createRadialGradient(
            this.x, this.y, 0,
            this.x, this.y, this.size * 1.2
        )
        gradient.addColorStop(0, `rgba(255, 255, 255, ${this.alpha * 0.95})`)
        gradient.addColorStop(0.4, `rgba(255, 255, 255, ${this.alpha * 0.7})`)
        gradient.addColorStop(0.7, `rgba(255, 255, 255, ${this.alpha * 0.3})`)
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
        
        ctx.fillStyle = gradient
        ctx.fill()
        
        ctx.restore()
    }
}

/**
 * Create particles along mouse path
 */
const createParticlesAlongPath = () =>
{
    const x = mouse.x * trailSize
    const y = mouse.y * trailSize
    const prevX = previousMouse.x * trailSize
    const prevY = previousMouse.y * trailSize
    
    const distance = Math.sqrt((x - prevX) ** 2 + (y - prevY) ** 2)
    const steps = Math.max(1, Math.floor(distance / trailSettings.particleDensity))
    
    // Dynamic size based on velocity
    const dynamicSize = trailSettings.baseSize + Math.min(mouseVelocity * 2, 100)
    
    for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const px = prevX + (x - prevX) * t
        const py = prevY + (y - prevY) * t
        
        // Add some randomness for organic feel
        const offsetX = (Math.random() - 0.5) * 10
        const offsetY = (Math.random() - 0.5) * 10
        
        particles.push(new TrailParticle(
            px + offsetX,
            py + offsetY,
            dynamicSize * (0.8 + Math.random() * 0.4),
            1.0
        ))
    }
}

/**
 * Create automatic random particles
 */
let lastAutoParticle = Date.now()
const createAutoParticle = () =>
{
    const now = Date.now()
    if (now - lastAutoParticle > trailSettings.autoParticleInterval) {
        const x = (Math.random() * 0.8 + 0.1) * trailSize
        const y = (Math.random() * 0.8 + 0.1) * trailSize
        
        particles.push(new TrailParticle(
            x, y,
            trailSettings.autoParticleSize * (0.5 + Math.random() * 0.5),
            1.5
        ))
        
        lastAutoParticle = now
    }
}

/**
 * Update and draw all particles
 */
const updateTrail = () =>
{
    // Clear canvas
    trailCtx.fillStyle = 'black'
    trailCtx.fillRect(0, 0, trailSize, trailSize)
    
    // Update and draw particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i]
        
        if (!particle.update()) {
            particles.splice(i, 1)
        } else {
            particle.draw(trailCtx)
        }
    }
    
    trailTexture.needsUpdate = true
}

/**
 * Animate
 */
const tick = () =>
{
    const now = Date.now()
    
    // Check if mouse is still moving (with delay)
    if (now - lastMoveTime > trailSettings.movementDelay) {
        isMoving = false
        mouseVelocity *= 0.9
    }
    
    // Create particles along mouse path if moving
    if (isMoving && mouse.x >= 0 && mouse.x <= 1 && mouse.y >= 0 && mouse.y <= 1)
    {
        createParticlesAlongPath()
    }
    
    // Create automatic particles when mouse is not moving
    if (!isMoving || now - lastMoveTime > 1000) {
        createAutoParticle()
    }
    
    // Update all particles and redraw canvas
    updateTrail()
    
    // Render
    renderer.render(scene, camera)

    // Call tick again on the next frame
    window.requestAnimationFrame(tick)
}

tick()