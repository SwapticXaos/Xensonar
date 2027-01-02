// Keep the shared interval parser in the editor chunk, outside the playing path.
panelModels.holomorph = () => {
  const model = __XenHolomorph.load().panel();
  return {
    ...model,
    sections: (params, id) => model.sections(params, id).map(section => ({
      ...section,
      controls: section.controls.map(c => !c.options && (c.key === 'kinA' || c.key === 'kinB')
        ? panelRatio(c.key, c.label, c.min, c.max, c.hint) : c)
    }))
  };
};
