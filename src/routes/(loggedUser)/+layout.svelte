<script lang="ts">
	import '../../app.css';

	const { children } = $props();
</script>

<!--
	Desplazamiento normal de la página. Antes iba dentro de un ScrollArea, que deja
	crecer el contenido a lo ancho: en celular los textos no se acomodaban y se
	salían de la pantalla.
-->
<div class="flex min-h-screen flex-col">
	{@render children()}
</div>
