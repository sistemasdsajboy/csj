<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { formatDate } from '$lib/utils/dates';
	import type { NovedadFuncionario } from '@prisma/client';
	import Trash2Icon from 'lucide-svelte/icons/trash-2';
	import NovedadForm from './novedad-form.svelte';

	let { novedades, diasNoHabiles }: { novedades: NovedadFuncionario[]; diasNoHabiles: Record<string, number[]> } = $props();
</script>

{#snippet acciones(novedad: NovedadFuncionario)}
	<div class="flex flex-row items-center gap-1">
		<NovedadForm {diasNoHabiles} despachoId={novedad.despachoId} {novedad} />
		<form action="?/deleteNovedad" method="post">
			<Input type="hidden" name="novedadId" value={novedad.id} />
			<Button type="submit" variant="destructive" title="Eliminar novedad">
				<Trash2Icon class="h-4 w-4" />
			</Button>
		</form>
	</div>
{/snippet}

{#if novedades.length > 0}
	<!-- En celular, una tarjeta por novedad: en tabla, las observaciones largas dejaban cada fila altísima. -->
	<div class="space-y-3 md:hidden">
		{#each novedades as novedad}
			<div class="space-y-2 rounded-lg border p-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="font-medium">{novedad.type}</span>
					<Badge variant="secondary">{formatDate(novedad.from)}-{formatDate(novedad.to)}</Badge>
				</div>
				<div class="flex flex-wrap gap-x-4 text-sm text-slate-600 dark:text-slate-400">
					<span>Días hábiles: <span class="font-medium text-slate-900 dark:text-slate-100">{novedad.days}</span></span>
					<span>Días descontables: <span class="font-medium text-slate-900 dark:text-slate-100">{novedad.diasDescontables}</span></span>
				</div>
				{#if novedad.notes}
					<p class="text-sm">{novedad.notes}</p>
				{/if}
				{@render acciones(novedad)}
			</div>
		{/each}
	</div>

	<div class="hidden overflow-x-auto md:block">
		<table class="table-auto border-collapse">
			<thead>
				<tr class="bg-gray-100 dark:bg-gray-800">
					<th class="px-2 py-2 text-center font-medium text-gray-700 dark:text-gray-300"> Tipo </th>
					<th class="px-2 py-2 text-center font-medium text-gray-700 dark:text-gray-300"> Periodo </th>
					<th class="px-2 py-2 text-center font-medium text-gray-700 dark:text-gray-300"> Días hábiles </th>
					<th class="px-2 py-2 text-center font-medium text-gray-700 dark:text-gray-300"> Días descontables </th>
					<th class="px-2 py-2 text-center font-medium text-gray-700 dark:text-gray-300"> Observaciones </th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each novedades as novedad}
					<tr class="border-b border-gray-200 dark:border-gray-700">
						<td class="text-nowrap px-2 text-gray-900 dark:text-gray-100">
							{novedad.type}
						</td>
						<td class="px-2 text-center text-gray-900 dark:text-gray-100">
							<Badge variant="secondary">{formatDate(novedad.from)}-{formatDate(novedad.to)}</Badge>
						</td>
						<td class="px-2 text-center text-gray-900 dark:text-gray-100">{novedad.days}</td>
						<td class="px-2 text-center text-gray-900 dark:text-gray-100">{novedad.diasDescontables}</td>
						<td class="px-2 text-gray-900 dark:text-gray-100">
							{novedad.notes}
						</td>
						<td class="px-2 text-gray-900 dark:text-gray-100">
							{@render acciones(novedad)}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{:else}
	<div class="text-slate-600">Sin novedades registradas en el periodo</div>
{/if}
