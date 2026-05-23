from PIL import Image, ImageDraw, ImageFont
import os

# Crear directorio de iconos
icons_dir = r"C:\Users\domin\Desktop\Horas de empresa\app\icons"
os.makedirs(icons_dir, exist_ok=True)

# Tamaños de iconos necesarios para PWA
sizes = [72, 96, 128, 144, 152, 192, 384, 512]

# Colores
BG_COLOR = "#1a73e8"
ICON_COLOR = "#FFFFFF"

for size in sizes:
    # Crear imagen
    img = Image.new('RGB', (size, size), BG_COLOR)
    draw = ImageDraw.Draw(img)
    
    # Márgenes
    margin = size // 8
    inner_size = size - (margin * 2)
    
    # Dibujar círculo exterior del reloj
    center = size // 2
    radius = inner_size // 2
    draw.ellipse(
        [center - radius, center - radius, center + radius, center + radius],
        outline=ICON_COLOR,
        width=size // 20
    )
    
    # Centro del reloj
    center_radius = size // 30
    draw.ellipse(
        [center - center_radius, center - center_radius, center + center_radius, center + center_radius],
        fill=ICON_COLOR
    )
    
    # Aguja de la hora (más corta)
    hour_length = radius // 2
    draw.line(
        [center, center, center, center - hour_length],
        fill=ICON_COLOR,
        width=size // 30
    )
    
    # Aguja de los minutos (más larga)
    minute_length = int(radius * 0.7)
    draw.line(
        [center, center, center + minute_length // 2, center - minute_length],
        fill=ICON_COLOR,
        width=size // 40
    )
    
    # Pequeño calendario en la esquina
    cal_size = size // 5
    cal_margin = size // 12
    cal_x = size - cal_margin - cal_size
    cal_y = cal_margin
    
    # Fondo del calendario
    draw.rectangle(
        [cal_x, cal_y, cal_x + cal_size, cal_y + cal_size],
        fill="#FFFFFF"
    )
    
    # Línea superior roja del calendario
    draw.rectangle(
        [cal_x, cal_y, cal_x + cal_size, cal_y + cal_size // 4],
        fill="#d93025"
    )
    
    # Número del día
    try:
        font = ImageFont.load_default()
    except:
        font = None
    
    # Guardar
    img.save(os.path.join(icons_dir, f"icon-{size}.png"))
    print(f"Icono {size}x{size} creado")

print(f"\nTodos los iconos guardados en: {icons_dir}")
