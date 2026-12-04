@php
    $logoPath = public_path('logo-mercal-pdf.jpg');
    $logoDataUri = is_file($logoPath)
        ? 'data:image/jpeg;base64,'.base64_encode((string) file_get_contents($logoPath))
        : null;
@endphp
@if($logoDataUri)
    <img src="{{ $logoDataUri }}" alt="Logo Oficial MERCAL" style="width: 54px; height: 54px; object-fit: contain; display: block;">
@endif
