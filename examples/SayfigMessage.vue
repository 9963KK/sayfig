<script setup>
import {onMounted,onBeforeUnmount,ref,watch} from 'vue';

const props=defineProps({spec:Object});
const host=ref(null);
let message;
onMounted(async()=>{
  const {mountMessage}=await import('sayfig/chat');
  if(!host.value)return;
  message=mountMessage(host.value);
  if(props.spec)message.render(props.spec);
});
watch(()=>props.spec,spec=>{
  if(spec)message?.render(spec);
});
onBeforeUnmount(()=>message?.destroy());
</script>

<template><div ref="host"></div></template>
