import { mount } from 'svelte';
import Theory from './Theory.svelte';

const target = document.getElementById('theory');
if (target) {
  mount(Theory, { target });
}
