const tasks = [];
const form = document.querySelector('#form');
const input = document.querySelector('#task');
const list = document.querySelector('#list');

function render() {
  list.innerHTML = '';
  tasks.forEach((task, index) => {
    const li = document.createElement('li');
    li.innerHTML = `
      <input type="checkbox" ${task.done ? 'checked' : ''}>
      <span class="${task.done ? 'done' : ''}">${task.text}</span>
      <button type="button">Видалити</button>`;
    li.querySelector('input').addEventListener('change', () => {
      tasks[index].done = !tasks[index].done;
      render();
    });
    li.querySelector('button').addEventListener('click', () => {
      tasks.splice(index, 1);
      render();
    });
    list.appendChild(li);
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (input.value) {
    tasks.push({ text: input.value, done: false });
    input.value = '';
    render();
  }
});
