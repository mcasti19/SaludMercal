<?php

namespace Tests\Feature\Api;

use App\Models\Location;
use App\Services\EmployeeDirectory\SedeResolver;
use App\Support\PersonName;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Mapping of the corporate view data (names and dependences) to SaludMercal. */
class EmployeeDirectoryMappingTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_name_is_split_into_surnames_and_names(): void
    {
        $this->assertSame(['last_name' => 'Medina Estrada', 'first_name' => 'Jose Felix'], PersonName::split('MEDINA ESTRADA JOSE FELIX'));
        $this->assertSame(['last_name' => 'Moreno', 'first_name' => 'Neyla Josefina'], PersonName::split('MORENO , NEYLA JOSEFINA'));
        $this->assertSame(['last_name' => 'Villarroel Nadales', 'first_name' => 'Geornellys del Carmen'], PersonName::split('VILLARROEL NADALES, GEORNELLYS DEL CARMEN'));
        $this->assertSame(['last_name' => 'De la Rosa Perez', 'first_name' => 'Maria'], PersonName::split('DE LA ROSA PEREZ MARIA'));
        $this->assertSame(['last_name' => 'Perez', 'first_name' => 'Ana'], PersonName::split('PEREZ ANA'));
        $this->assertSame('Jose Medina', PersonName::short('Jose Felix', 'Medina Estrada'));
        $this->assertSame('Maria De la Rosa', PersonName::short('Maria', 'De la Rosa Perez'));
    }

    public function test_dependence_is_mapped_to_a_sede_by_contained_state_alias_or_default(): void
    {
        $central = Location::factory()->create(['name' => 'Sede Central', 'code' => 'HQ-CARACAS', 'state' => 'Distrito Capital']);
        $capital = Location::factory()->create(['name' => 'Capital', 'code' => 'MED-CAP', 'state' => 'Distrito Capital']);
        $amazonas = Location::factory()->create(['name' => 'Sede Mercal Amazonas', 'code' => 'MED-AMZ', 'state' => 'Amazonas']);
        $vargas = Location::factory()->create(['name' => 'Vargas', 'code' => 'MED-VAR', 'state' => 'La Guaira']);
        $resolver = app(SedeResolver::class);

        $this->assertSame($amazonas->id, $resolver->resolve('JEFATURA ESTADAL AMAZONAS')?->id);
        $this->assertSame($capital->id, $resolver->resolve('JEFATURA ESTADAL DISTRITO CAPITAL')?->id);
        $this->assertSame($vargas->id, $resolver->resolve('JEFATURA ESTADAL LA GUAIRA')?->id);
        $this->assertSame($vargas->id, $resolver->resolve('JEFATURA ESTADAL VARGAS')?->id);
        $this->assertSame($central->id, $resolver->resolve('GERENCIA DE COMPRAS PARA LA COMERCIALIZACION')?->id);
        $this->assertSame($central->id, $resolver->resolve('OFICINA DE GESTIÓN HUMANA')?->id);
        $this->assertSame($central->id, $resolver->resolve('AUDITORIA  INTERNA')?->id);
        $this->assertSame($central->id, $resolver->resolve('PRESIDENCIA')?->id);
        $this->assertNull($resolver->resolve('DEPENDENCIA DESCONOCIDA'));
    }
}
