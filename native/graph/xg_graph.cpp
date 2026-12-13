// Busses, channel mixing (Blink's AudioBus::SumFrom rules), pull rendering and the context.
#include "xg_node.h"
#include "xg_script.h"

namespace xg
{
// ------------------------------------------------------------------ mixing

namespace
{
inline void add (float* d, const float* s)            { for (int i = 0; i < kQuantum; ++i) d[i] += s[i]; }
inline void sma (float* d, const float* s, float k)   { for (int i = 0; i < kQuantum; ++i) d[i] += s[i] * k; }

void discreteSum (Bus& d, const Bus& s)
{
    const int n = std::min (d.channels, s.channels);
    for (int c = 0; c < n; ++c) add (d.ch (c), s.ch (c));
}
}

void Bus::sumFrom (const Bus& s, bool speakers)
{
    if (&s == this) return;
    if (s.silent) return;
    silent = false;
    const int ns = s.channels, nd = channels;
    if (ns == nd)
    {
        for (int c = 0; c < ns; ++c) add (ch (c), s.ch (c));
        return;
    }
    if (! speakers) { discreteSum (*this, s); return; }
    // channel order: L R C LFE SL SR (5.1); quad: L R SL SR
    if (ns < nd)
    {
        if (ns == 1 && (nd == 2 || nd == 4)) { add (ch (0), s.ch (0)); add (ch (1), s.ch (0)); }
        else if (ns == 1 && nd == 6) add (ch (2), s.ch (0));
        else if (ns == 2 && (nd == 4 || nd == 6)) { add (ch (0), s.ch (0)); add (ch (1), s.ch (1)); }
        else if (ns == 4 && nd == 6) { add (ch (0), s.ch (0)); add (ch (1), s.ch (1)); add (ch (4), s.ch (2)); add (ch (5), s.ch (3)); }
        else discreteSum (*this, s);
    }
    else
    {
        const float h = 0.5f, q = 0.25f, r = std::sqrt (0.5f);
        if (ns == 2 && nd == 1) { sma (ch (0), s.ch (0), h); sma (ch (0), s.ch (1), h); }
        else if (ns == 4 && nd == 1) { for (int c = 0; c < 4; ++c) sma (ch (0), s.ch (c), q); }
        else if (ns == 6 && nd == 1)
        {
            sma (ch (0), s.ch (0), r); sma (ch (0), s.ch (1), r); add (ch (0), s.ch (2));
            sma (ch (0), s.ch (4), h); sma (ch (0), s.ch (5), h);
        }
        else if (ns == 4 && nd == 2) { sma (ch (0), s.ch (0), h); sma (ch (0), s.ch (2), h); sma (ch (1), s.ch (1), h); sma (ch (1), s.ch (3), h); }
        else if (ns == 6 && nd == 2)
        {
            add (ch (0), s.ch (0)); sma (ch (0), s.ch (2), r); sma (ch (0), s.ch (4), r);
            add (ch (1), s.ch (1)); sma (ch (1), s.ch (2), r); sma (ch (1), s.ch (5), r);
        }
        else if (ns == 6 && nd == 4)
        {
            add (ch (0), s.ch (0)); sma (ch (0), s.ch (2), r);
            add (ch (1), s.ch (1)); sma (ch (1), s.ch (2), r);
            add (ch (2), s.ch (4)); add (ch (3), s.ch (5));
        }
        else discreteSum (*this, s);
    }
}

void Bus::copyFrom (const Bus& s, bool speakers)
{
    if (&s == this) return;
    if (s.channels == channels)
    {
        std::memcpy (data.data(), s.data.data(), sizeof (float) * (size_t) channels * kQuantum);
        silent = s.silent;
        return;
    }
    zero();
    sumFrom (s, speakers);
}

// ------------------------------------------------------------------ node

Node::Node (Context& c, int numInputs, int numOutputs) : ctx (c)
{
    inputs.resize ((size_t) numInputs);
    for (auto& in : inputs) in.reserve (4);
    inputBus.resize ((size_t) numInputs);
    outputs.resize ((size_t) numOutputs);
    outputFanout.assign ((size_t) numOutputs, 0);
    outNodes.reserve (4);
    for (auto& b : outputs) b.setChannels (1);
}

Param& Node::addParam (std::unique_ptr<Param> p)
{
    params[p->name] = p.get();
    ownedParams.push_back (std::move (p));
    return *ownedParams.back();
}

double Node::sampleRate() const  { return ctx.sampleRate; }
size_t Node::frame() const       { return ctx.frame; }
double Node::currentTime() const { return ctx.currentTime(); }

int Node::liveInputs() const
{
    int n = 0;
    for (auto& in : inputs) n += (int) in.size();
    return n;
}

bool Node::inputConnected (int i) const
{
    for (auto& c : inputs[(size_t) i]) if (! c.node->disabled) return true;
    return false;
}

int Node::computedInputChannels (int i) const
{
    if (countMode == CountMode::Explicit) return channelCount;
    int m = 1;
    for (auto& c : inputs[(size_t) i]) if (! c.node->disabled) m = std::max (m, c.node->outputs[(size_t) c.output].channels);
    if (countMode == CountMode::ClampedMax) m = std::min (m, channelCount);
    return m;
}

void Node::pullInputs (uint64_t q)
{
    for (size_t i = 0; i < inputs.size(); ++i)
    {
        Bus& in = inputBus[i];
        // pull first: a source's channel count is only known after it rendered
        for (auto& c : inputs[i]) if (! c.node->disabled) c.node->pullOutput (c.output, q);
        in.setChannels (computedInputChannels ((int) i));
        in.zero();
        const bool speakers = interpretation == Interp::Speakers;
        for (auto& c : inputs[i]) if (! c.node->disabled) in.sumFrom (c.node->outputs[(size_t) c.output], speakers);
    }
}

const Bus& Node::pullOutput (int index, uint64_t q)
{
    renderOnce (q);
    return outputs[(size_t) index];
}

void Node::renderOnce (uint64_t q)
{
    if (renderedQuantum == q) return;                          // also a cycle: last quantum's output (Blink)
    renderedQuantum = q;
    pullInputs (q);
    bool silentInputs = true;
    for (auto& b : inputBus) silentInputs = silentInputs && b.silent;
    if (silentInputs && propagatesSilence())
    {
        for (auto& o : outputs) o.zero();
        processParamsOnly();
    }
    else
    {
        for (auto& o : outputs) o.silent = false;              // process() zeroes what it leaves silent
        process();
    }
    if (! silentInputs) lastNonSilentTime = (double) (frame() + kQuantum) / sampleRate();
}

bool Node::propagatesSilence() const
{
    return lastNonSilentTime + latencyTime() + tailTime() < currentTime();
}

bool Node::setProp (const std::string& name, Value& v)
{
    if (name == "channelCount") { channelCount = std::clamp ((int) v.num, 1, kMaxChannels); return true; }
    if (name == "channelCountMode")
    {
        countMode = v.str == "explicit" ? CountMode::Explicit : v.str == "clamped-max" ? CountMode::ClampedMax : CountMode::Max;
        return true;
    }
    if (name == "channelInterpretation") { interpretation = v.str == "discrete" ? Interp::Discrete : Interp::Speakers; return true; }
    return false;
}

// ------------------------------------------------------------------ context

class DestinationNode : public Node
{
public:
    DestinationNode (Context& c, int ch) : Node (c, 1, 1)
    {
        type = "destination"; channelCount = ch; countMode = CountMode::Explicit;
    }
    void process() override
    {
        outputs[0].setChannels (inputBus[0].channels);
        outputs[0].copyFrom (inputBus[0], true);
    }
};

Context::Context (double sr, int destinationChannels) : sampleRate (sr)
{
    // room up front: the audio thread inserts here when it applies commands
    nodes.reserve (8192);
    buffers.reserve (1024);
    waves.reserve (256);
    retired.reserve (1024);
    events.reserve (128);
    autoPull.reserve (1024); sources.reserve (4096); deadScratch.reserve (4096); releasedIds.reserve (4096);
    finishedSources.reserve (4096); tailNodes.reserve (4096); work.reserve (4096);
    auto d = std::make_unique<DestinationNode> (*this, destinationChannels);
    d->id = 0;
    destination = d.get();
    nodes[0] = std::move (d);
}

Context::~Context()
{
    // Destroy all nodes (including overflow garbage) while scriptHost is still alive.
    nodes.clear();
    garbage.clear();
    retired.clear();
    for (auto& slot : audioBlobSlots)
    {
        slot.used = false;
        slot.id = 0;
        slot.blob.storage.reset();
    }
    audioBlobCount = 0;
    {
        std::lock_guard<std::mutex> l (blobMutex);
        blobs.clear();
    }
    scriptHost.reset();
}

void Context::addNode (std::unique_ptr<Node> n)
{
    if (n->needsAutomaticPull()) autoPull.push_back (n.get());
    if (n->isSource())
    {
        n->sourceIndex = sources.size();
        sources.push_back (n.get());
    }
    const int id = n->id;
    nodes[id] = std::move (n);
}

Node* Context::node (int id) const
{
    auto it = nodes.find (id);
    return it == nodes.end() ? nullptr : it->second.get();
}

std::shared_ptr<const BufferData> Context::buffer (int id) const
{
    auto it = buffers.find (id);
    return it == buffers.end() ? nullptr : it->second;
}

std::shared_ptr<const PeriodicWaveTables> Context::wave (int id) const
{
    auto it = waves.find (id);
    return it == waves.end() ? nullptr : it->second;
}

namespace
{
void addOutNode (Node* src, Node* dst)
{
    for (auto& e : src->outNodes)
        if (e.node == dst) { e.count++; return; }
    src->outNodes.push_back ({ dst, 1 });
}

void removeOutNode (Node* src, Node* dst, int n = 1)
{
    for (size_t i = 0; i < src->outNodes.size(); ++i)
        if (src->outNodes[i].node == dst)
        {
            src->outNodes[i].count -= n;
            if (src->outNodes[i].count <= 0)
            {
                src->outNodes[i] = src->outNodes.back();
                src->outNodes.pop_back();
            }
            return;
        }
}

void addOutParam (Node* src, Node* dst, Param* p)
{
    for (auto& e : src->outParams)
        if (e.node == dst && e.param == p) { e.count++; return; }
    src->outParams.push_back ({ dst, p, 1 });
}

void removeOutParam (Node* src, Node* dst, Param* p, int n = 1)
{
    for (size_t i = 0; i < src->outParams.size(); ++i)
        if (src->outParams[i].node == dst && src->outParams[i].param == p)
        {
            src->outParams[i].count -= n;
            if (src->outParams[i].count <= 0)
            {
                src->outParams[i] = src->outParams.back();
                src->outParams.pop_back();
            }
            return;
        }
}
}

bool Context::connect (int src, int output, int dst, int input)
{
    Node* s = node (src); Node* d = node (dst);
    if (! s || ! d || output < 0 || output >= (int) s->outputs.size() || input < 0 || input >= (int) d->inputs.size()) return false;
    auto& list = d->inputs[(size_t) input];
    for (auto& c : list) if (c.node == s && c.output == output) return true;       // already connected
    list.push_back ({ s, output });
    s->outputFanout[(size_t) output]++;
    addOutNode (s, d);
    makeConnection (d);
    return true;
}

bool Context::connectParam (int src, int output, int dst, const std::string& name)
{
    Node* s = node (src); Node* d = node (dst);
    if (! s || ! d || output < 0 || output >= (int) s->outputs.size()) return false;
    auto it = d->params.find (name);
    if (it == d->params.end()) return false;
    auto& list = it->second->inputs;
    for (auto& c : list) if (c.node == s && c.output == output) return true;
    list.push_back ({ s, output });
    s->outputFanout[(size_t) output]++;
    addOutParam (s, d, it->second);
    return true;
}

void Context::disconnect (int src, int output, int dst, int input)
{
    Node* s = node (src);
    if (! s) return;
    auto dropFromNode = [&] (Node* target)
    {
        int removed = 0;
        for (size_t i = 0; i < target->inputs.size(); ++i)
        {
            if (input >= 0 && (int) i != input) continue;
            auto& list = target->inputs[i];
            for (size_t k = list.size(); k-- > 0;)
                if (list[k].node == s && (output < 0 || list[k].output == output))
                {
                    s->outputFanout[(size_t) list[k].output]--;
                    list.erase (list.begin() + (std::ptrdiff_t) k);
                    removed++;
                }
        }
        if (removed > 0)
        {
            removeOutNode (s, target, removed);
            for (int r = 0; r < removed; ++r) breakConnection (target);
        }
    };
    if (dst >= 0)
    {
        if (Node* target = node (dst)) dropFromNode (target);
        return;
    }
    // disconnect() with no destination: drop matching edges across all outgoing nodes and params
    for (size_t idx = s->outNodes.size(); idx-- > 0;)
    {
        Node* target = s->outNodes[idx].node;
        dropFromNode (target);
    }
    for (size_t idx = s->outParams.size(); idx-- > 0;)
    {
        Node* owner = s->outParams[idx].node;
        Param* p = s->outParams[idx].param;
        int removed = 0;
        for (size_t k = p->inputs.size(); k-- > 0;)
            if (p->inputs[k].node == s && (output < 0 || p->inputs[k].output == output))
            {
                s->outputFanout[(size_t) p->inputs[k].output]--;
                p->inputs.erase (p->inputs.begin() + (std::ptrdiff_t) k);
                removed++;
            }
        if (removed > 0) removeOutParam (s, owner, p, removed);
    }
}

void Context::disconnectParam (int src, int output, int dst, const std::string& name)
{
    Node* s = node (src); Node* d = node (dst);
    if (! s || ! d) return;
    auto it = d->params.find (name);
    if (it == d->params.end()) return;
    auto& list = it->second->inputs;
    int removed = 0;
    for (size_t k = list.size(); k-- > 0;)
        if (list[k].node == s && (output < 0 || list[k].output == output))
        {
            s->outputFanout[(size_t) list[k].output]--;
            list.erase (list.begin() + (std::ptrdiff_t) k);
            removed++;
        }
    if (removed > 0) removeOutParam (s, d, it->second, removed);
}

void Context::release (int id)
{
    if (id == 0) return;
    if (Node* n = node (id); n && ! n->released)
    {
        n->released = true;
        releasedIds.push_back (id);
    }
}

void Context::detach (Node* n)
{
    // Remove outgoing node edges (O(out-degree))
    while (! n->outNodes.empty())
    {
        Node* other = n->outNodes.back().node;
        n->outNodes.pop_back();
        int removed = 0;
        for (auto& list : other->inputs)
            for (size_t k = list.size(); k-- > 0;)
                if (list[k].node == n)
                {
                    list.erase (list.begin() + (std::ptrdiff_t) k);
                    removed++;
                }
        if (other != n)
            for (int r = 0; r < removed; ++r) breakConnection (other);
    }
    // Remove outgoing param edges (O(out-degree))
    while (! n->outParams.empty())
    {
        Param* p = n->outParams.back().param;
        n->outParams.pop_back();
        for (size_t k = p->inputs.size(); k-- > 0;)
            if (p->inputs[k].node == n) p->inputs.erase (p->inputs.begin() + (std::ptrdiff_t) k);
    }
    // Remove incoming edges from upstream nodes' fanout and adjacency lists (O(in-degree))
    for (auto& list : n->inputs)
        for (auto& c : list)
        {
            c.node->outputFanout[(size_t) c.output]--;
            removeOutNode (c.node, n, 1);
        }
    for (auto& [name, p] : n->params)
        for (auto& c : p->inputs)
        {
            c.node->outputFanout[(size_t) c.output]--;
            removeOutParam (c.node, n, p, 1);
        }
    autoPull.erase (std::remove (autoPull.begin(), autoPull.end(), n), autoPull.end());
    tailNodes.erase (std::remove (tailNodes.begin(), tailNodes.end(), n), tailNodes.end());
    finishedSources.erase (std::remove (finishedSources.begin(), finishedSources.end(), n), finishedSources.end());
    removeSource (n);
}

void Context::removeSource (Node* n)
{
    if (n->sourceIndex >= sources.size() || sources[n->sourceIndex] != n) return;
    const size_t idx = n->sourceIndex;
    Node* last = sources.back();
    sources[idx] = last;
    last->sourceIndex = idx;
    sources.pop_back();
    n->sourceIndex = ~(size_t) 0;
}

bool Context::hasEnabledUpstream (const Node* n)
{
    for (const auto& list : n->inputs)
        for (const auto& c : list)
            if (! c.node->disabled) return true;
    return false;
}

// ------------------------------------------------------------------ enable / disable (Blink's AudioHandler)

void Context::startedSource (Node* n) { makeConnection (n); }

void Context::makeConnection (Node* n)
{
    n->connectionRefCount++;
    // EnableOutputsIfNecessary
    tailNodes.erase (std::remove (tailNodes.begin(), tailNodes.end(), n), tailNodes.end());
    if (n->disabled && n->connectionRefCount > 0) enableOutputs (n);
}

void Context::breakConnection (Node* n)
{
    n->connectionRefCount--;
    if (! n->connectionRefCount
        || (! n->isSource() && ! n->needsAutomaticPull() && ! n->inputs.empty() && ! hasEnabledUpstream (n)))
        disableOutputsIfNecessary (n);
}

void Context::disableOutputsIfNecessary (Node* n)
{
    if (n == destination || n->disabled) return;
    if (n->isSource() || n->needsAutomaticPull())
    {
        if (n->connectionRefCount > 0) return;
    }
    else if (hasEnabledUpstream (n))
    {
        return;
    }
    if (n->requiresTailProcessing())
    {
        if (std::find (tailNodes.begin(), tailNodes.end(), n) == tailNodes.end()) tailNodes.push_back (n);
    }
    else disableOutputs (n);
}

void Context::disableOutputs (Node* first)
{
    work.clear();
    work.push_back (first);
    first->disabled = true;
    while (! work.empty())
    {
        Node* n = work.back();
        work.pop_back();
        for (const auto& edge : n->outNodes)
        {
            Node* d = edge.node;
            if (d->disabled || d == destination || d->isSource() || d->needsAutomaticPull() || d->inputs.empty()) continue;
            if (hasEnabledUpstream (d)) continue;
            if (d->requiresTailProcessing())
            {
                if (std::find (tailNodes.begin(), tailNodes.end(), d) == tailNodes.end()) tailNodes.push_back (d);
            }
            else { d->disabled = true; work.push_back (d); }
        }
    }
}

void Context::enableOutputs (Node* first)
{
    work.clear();
    work.push_back (first);
    first->disabled = false;
    while (! work.empty())
    {
        Node* n = work.back();
        work.pop_back();
        for (const auto& edge : n->outNodes)
        {
            Node* d = edge.node;
            tailNodes.erase (std::remove (tailNodes.begin(), tailNodes.end(), d), tailNodes.end());
            if (d->disabled && d->connectionRefCount > 0) { d->disabled = false; work.push_back (d); }
        }
    }
}

void Context::postRender()
{
    // BreakConnections: finished sources drop their "playing" reference and leave ctx.sources immediately
    // (a finished one-shot ScheduledSource can never play again, so handleStoppable() no longer scans it).
    if (! finishedSources.empty())
    {
        // breakConnection never adds to finishedSources, so the list can be walked in place
        for (size_t k = 0; k < finishedSources.size(); ++k)
        {
            Node* s = finishedSources[k];
            if (s->isSource() && s->sourceFinished()) removeSource (s);
            breakConnection (s);
        }
        finishedSources.clear();
    }
    // UpdateTailProcessingHandlers: tail nodes whose tail has played out disable their outputs
    for (size_t k = tailNodes.size(); k-- > 0;)
    {
        Node* n = tailNodes[k];
        if (n->propagatesSilence())
        {
            tailNodes.erase (tailNodes.begin() + (std::ptrdiff_t) k);
            disableOutputs (n);
        }
    }
}

void Context::collect()
{
    // Bounded incremental GC: inspect only explicitly released nodes, detaching at most 16 per quantum
    // so JS FinalizationRegistry waves of hundreds of transient nodes never cause a single-quantum audio spike.
    if (releasedIds.empty()) return;
    static constexpr size_t kMaxInspectPerQuantum = 64;
    static constexpr size_t kMaxDetachPerQuantum = 16;
    if (releaseCursor >= releasedIds.size()) releaseCursor = 0;
    size_t inspected = 0, detached = 0;
    while (! releasedIds.empty() && inspected < kMaxInspectPerQuantum && detached < kMaxDetachPerQuantum)
    {
        if (releaseCursor >= releasedIds.size()) releaseCursor = 0;
        const int id = releasedIds[releaseCursor];
        ++inspected;
        auto it = nodes.find (id);
        if (it == nodes.end() || id == 0)
        {
            releasedIds[releaseCursor] = releasedIds.back();
            releasedIds.pop_back();
            continue;
        }
        Node* n = it->second.get();
        bool fanout = false;
        for (int f : n->outputFanout) fanout = fanout || f > 0;
        bool remove;
        if (! fanout && ! n->needsAutomaticPull()) remove = true;                    // nothing can hear it
        else if (n->isSource()) remove = n->sourceFinished();
        else remove = n->liveInputs() == 0 && n->propagatesSilence();
        if (remove)
        {
            detach (n);
            garbage.push_back (std::move (it->second));
            nodes.erase (it);
            releasedIds[releaseCursor] = releasedIds.back();
            releasedIds.pop_back();
            ++detached;
        }
        else
        {
            ++releaseCursor;
        }
    }
}

void Context::render (float* const* out, int channels)
{
    const Bus& b = destination->pullOutput (0, quantum);
    for (Node* n : autoPull) n->renderOnce (quantum);
    postRender();
    for (int c = 0; c < channels; ++c)
    {
        if (c < b.channels && ! b.silent) std::memcpy (out[c], b.ch (c), sizeof (float) * kQuantum);
        else std::memset (out[c], 0, sizeof (float) * kQuantum);
    }
    frame += kQuantum;
    ++quantum;
    for (Node* n : sources) n->handleStoppable();              // Blink's HandleStoppableSourceNodes
    collect();
}
}
