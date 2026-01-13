uniform sampler2D uImage1;
uniform sampler2D uImage2;
uniform sampler2D uTrail;

varying vec2 vUv;

void main()
{
    // Sample both images
    vec4 image1Color = texture2D(uImage1, vUv);
    vec4 image2Color = texture2D(uImage2, vUv);
    
    // Multi-sample the trail mask for better anti-aliasing
    vec2 texelSize = vec2(1.0) / vec2(2048.0);
    float trailMask = 0.0;
    
    // 3x3 sampling for smoother edges
    for(float x = -1.0; x <= 1.0; x += 1.0) {
        for(float y = -1.0; y <= 1.0; y += 1.0) {
            vec2 offset = vec2(x, y) * texelSize * 0.5;
            trailMask += texture2D(uTrail, vUv + offset).r;
        }
    }
    trailMask /= 9.0;
    
    // Double smoothstep for ultra-smooth blending
    trailMask = smoothstep(0.0, 0.6, trailMask);
    trailMask = smoothstep(0.0, 1.0, trailMask);
    
    // Mix between image1 (base) and image2 (revealed) based on the trail mask
    vec4 finalColor = mix(image1Color, image2Color, trailMask);
    
    gl_FragColor = finalColor;
}