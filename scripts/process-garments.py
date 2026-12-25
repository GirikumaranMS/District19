import cv2
import numpy as np
from PIL import Image, ImageFilter
import os

os.makedirs('public/images/garments', exist_ok=True)

COLORS = {
    'white': (248, 249, 250),
    'black': (28, 28, 28),
    'green': (27, 77, 62),
    'red': (196, 30, 58),
    'brown': (92, 64, 51),
    'navy': (27, 38, 59),
    'maroon': (128, 0, 0),
}

def remove_background(img_bgr, threshold=242):
    # Convert to grayscale
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    
    # Background is white / near white
    # Create smooth alpha mask with soft feathering
    # Pixels > 248 are fully transparent, pixels < 230 are fully opaque
    alpha = np.zeros_like(gray, dtype=np.float32)
    alpha[gray < 225] = 1.0
    transition = (gray >= 225) & (gray <= 248)
    alpha[transition] = (248 - gray[transition]) / (248 - 225)
    
    # Smooth alpha slightly for clean anti-aliasing
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    alpha_uint8 = (alpha * 255).astype(np.uint8)
    
    # Return 4-channel BGRA
    b, g, r = cv2.split(img_bgr)
    return cv2.merge([b, g, r, alpha_uint8])

def tint_garment(bgra_img, target_rgb, is_white_base=True):
    # Split into BGR and Alpha
    b, g, r, a = cv2.split(bgra_img)
    bgr = cv2.merge([b, g, r])
    
    target_r, target_g, target_b = target_rgb
    
    if is_white_base:
        # Convert to float
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
        # Normalize gray so the fabric highlights are near 1.0
        # For colored fabric: target_rgb * (gray normalized)
        if target_rgb == (248, 249, 250): # white
            out_bgr = bgr
        elif target_rgb == (28, 28, 28): # rich black
            # Deep black with preserved highlights and folds
            black_level = np.clip(gray * 55, 12, 110).astype(np.uint8)
            out_bgr = cv2.merge([black_level, black_level, black_level])
        else:
            # Color multiply with gamma
            tb = np.clip(gray * target_b * 1.05, 0, 255).astype(np.uint8)
            tg = np.clip(gray * target_g * 1.05, 0, 255).astype(np.uint8)
            tr = np.clip(gray * target_r * 1.05, 0, 255).astype(np.uint8)
            out_bgr = cv2.merge([tb, tg, tr])
    else:
        # Black base (for sweatshirt)
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
        # Normalize
        g_min, g_max = gray.min(), gray.max()
        norm_gray = (gray - g_min) / max(0.01, (g_max - g_min))
        
        if target_rgb == (28, 28, 28): # black
            out_bgr = bgr
        elif target_rgb == (248, 249, 250): # white
            white_level = np.clip(180 + norm_gray * 70, 0, 255).astype(np.uint8)
            out_bgr = cv2.merge([white_level, white_level, white_level])
        else:
            tb = np.clip(norm_gray * target_b + 20, 0, 255).astype(np.uint8)
            tg = np.clip(norm_gray * target_g + 20, 0, 255).astype(np.uint8)
            tr = np.clip(norm_gray * target_r + 20, 0, 255).astype(np.uint8)
            out_bgr = cv2.merge([tb, tg, tr])

    ob, og, or_ = cv2.split(out_bgr)
    return cv2.merge([ob, og, or_, a])

def main():
    tee_path = r'C:\Users\girim\.gemini\antigravity\brain\14d2a555-e199-4e5e-a25d-45b3521dd46b\master_tee_white_1795168877882.jpg'
    hoodie_path = r'C:\Users\girim\.gemini\antigravity\brain\14d2a555-e199-4e5e-a25d-45b3521dd46b\master_hoodie_white_1795168911504.jpg'
    sweat_path = r'C:\Users\girim\.gemini\antigravity\brain\14d2a555-e199-4e5e-a25d-45b3521dd46b\sweatshirt_preview_1795164528383.jpg'

    tee_raw = cv2.imread(tee_path)
    hoodie_raw = cv2.imread(hoodie_path)
    sweat_raw = cv2.imread(sweat_path)

    # Cutout backgrounds
    tee_cutout = remove_background(tee_raw)
    hoodie_cutout = remove_background(hoodie_raw)
    sweat_cutout = remove_background(sweat_raw)

    print('Backgrounds removed cleanly.')

    # Resize master cutouts to 600x600 for sharp web delivery
    dim = (600, 600)
    tee_cutout = cv2.resize(tee_cutout, dim, interpolation=cv2.INTER_AREA)
    hoodie_cutout = cv2.resize(hoodie_cutout, dim, interpolation=cv2.INTER_AREA)
    sweat_cutout = cv2.resize(sweat_cutout, dim, interpolation=cv2.INTER_AREA)

    for color_name, rgb in COLORS.items():
        # 1. Tee
        t_img = tint_garment(tee_cutout, rgb, is_white_base=True)
        cv2.imwrite(f'public/images/garments/tee-{color_name}.png', t_img)

        # 2. Hoodie
        h_img = tint_garment(hoodie_cutout, rgb, is_white_base=True)
        cv2.imwrite(f'public/images/garments/hoodie-{color_name}.png', h_img)

        # 3. Sweatshirt
        s_img = tint_garment(sweat_cutout, rgb, is_white_base=False)
        cv2.imwrite(f'public/images/garments/sweatshirt-{color_name}.png', s_img)

        print(f'Generated {color_name} for tee, hoodie, sweatshirt.')

    # Generate isolated thumbnails for 01 GARMENT
    # 1. thumb-tee: Red Tee on clean transparent/light gray card
    t_red = tint_garment(tee_cutout, COLORS['red'], is_white_base=True)
    t_thumb = cv2.resize(t_red, (140, 140), interpolation=cv2.INTER_AREA)
    cv2.imwrite('public/images/garments/thumb-tee.png', t_thumb)

    # 2. thumb-hoodie: White Hoodie
    h_white = tint_garment(hoodie_cutout, COLORS['white'], is_white_base=True)
    h_thumb = cv2.resize(h_white, (140, 140), interpolation=cv2.INTER_AREA)
    cv2.imwrite('public/images/garments/thumb-hoodie.png', h_thumb)

    # 3. thumb-sweatshirt: Black Sweatshirt
    s_black = tint_garment(sweat_cutout, COLORS['black'], is_white_base=False)
    s_thumb = cv2.resize(s_black, (140, 140), interpolation=cv2.INTER_AREA)
    cv2.imwrite('public/images/garments/thumb-sweatshirt.png', s_thumb)

    print('Clean thumbnails saved successfully!')

if __name__ == '__main__':
    main()
